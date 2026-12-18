import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { after, before, describe, it } from "node:test";
import sharp from "sharp";
import { AIGenerationKind, CardAssetKind } from "@/generated/prisma/enums";
import { validateImageBytes } from "@/lib/image-validation";
import { prisma } from "@/lib/prisma";
import { createLocalStorage } from "@/lib/storage";
import {
  createAICardDraft,
  generateBackgroundForCard,
  generateConceptForCard,
  getOwnedAssetFile,
  renderCardPreview,
  type AIDeps,
} from "@/services/ai/ai-card-orchestrator.service";
import { createCloudflareImageGenerator } from "@/services/ai/cloudflare-image.service";
import { AIServiceError } from "@/services/ai/errors";
import { createGeminiGenerator } from "@/services/ai/gemini.service";
import type { CardConcept } from "@/services/ai/schemas";

/**
 * Tests RÉELS du parcours complet (consomment le quota gratuit) : `pnpm test:live`.
 * demande → Gemini (textes + direction artistique [+ analyse photo]) → Cloudflare FLUX → composition.
 * Coût : 2 requêtes Gemini + 2 images Cloudflare. Données de test supprimées à la fin.
 * Si le quota Gemini est épuisé, les tests suivants sont ignorés (aucun appel inutile).
 */

const outDir = process.env.LIVE_OUTPUT_DIR ?? path.join(os.tmpdir(), "foryou-live");
const photoPath = process.env.LIVE_PHOTO_PATH;
const hasKeys = Boolean(process.env.GEMINI_API_KEY?.trim() && process.env.CLOUDFLARE_ACCOUNT_ID?.trim() && process.env.CLOUDFLARE_API_TOKEN?.trim());
const sessionIds: string[] = [];
let deps: AIDeps;
let quotaExhausted = false;

/** Formules creuses interdites par les consignes de rédaction. */
const CLICHES = [/en ce jour (si )?spécial/i, /que tous tes rêves se réalisent/i, /je tenais à te dire/i, /plein de bonheur et de joie/i, /\p{Extended_Pictographic}/u];

async function newSession() {
  const s = await prisma.guestSession.create({
    data: { tokenHash: createHash("sha256").update(randomBytes(32)).digest("hex"), expiresAt: new Date(Date.now() + 86_400_000) },
  });
  sessionIds.push(s.id);
  return s.id;
}

function checkConcept(concept: CardConcept, label: string) {
  assert.deepEqual(concept.variants.map((v) => v.style), ["emotional", "elegant", "simple"]);
  assert.equal(new Set(concept.variants.map((v) => v.mainMessage)).size, 3, "3 messages distincts");
  assert.equal(new Set(concept.variants.map((v) => v.title)).size, 3, "3 titres distincts");
  for (const v of concept.variants) {
    assert.equal(v.language, "fr");
    assert.ok(v.mainMessage.length <= 420, `${label} ${v.style} : message trop long`);
    assert.ok(v.title.split(/\s+/).length <= 7, `${label} ${v.style} : titre trop long (${v.title})`);
    for (const c of CLICHES) assert.doesNotMatch(`${v.title} ${v.mainMessage} ${v.closingMessage}`, c, `${label} ${v.style} : formule interdite`);
  }
  const a = concept.artDirection;
  assert.ok(a.imagePrompt.length >= 40);
  assert.doesNotMatch(a.imagePrompt, /["“”«»]/, "le prompt image ne cite aucun texte à écrire");
}

function print(concept: CardConcept, seconds: string, label: string) {
  console.log(`\n========== ${label} — Gemini ${seconds} s ==========`);
  console.log(`[compréhension] ${concept.understanding.occasion} | ${concept.understanding.relationship} | ton : ${concept.understanding.desiredTone} | émotions : ${concept.understanding.emotions.join(", ")}`);
  for (const v of concept.variants) console.log(`\n[${v.style}] ${v.title}\n${v.mainMessage}\n— ${v.closingMessage}\n(${v.tone} · ${v.shortDescription})`);
  const a = concept.artDirection;
  console.log(`\n[direction] style : ${a.graphicStyle} | ambiance : ${a.mood}\nconcept : ${a.concept}\ncomposition : ${a.composition}\npalette : ${a.palette.map((p) => `${p.hex} ${p.name}`).join(", ")}\ndécor : ${a.decorativeElements.join(", ")} | textures : ${a.textures.join(", ")}\nà éviter : ${a.avoid.join(", ")}\nzone de texte : ${a.textZone} | police : ${a.suggestedFont} | texte ${a.suggestedTextColor}\ninspirations : ${a.referenceInspirations.map((r) => `${r.referenceId} → ${r.principle}`).join(" ; ") || "aucune"}\nphoto : ${a.photoPlacement ? JSON.stringify(a.photoPlacement) : "—"}`);
  if (concept.photoAnalysis) console.log(`[analyse photo] ${JSON.stringify(concept.photoAnalysis)}`);
}

async function runFlow(label: string, description: string, photoBytes: Buffer | null) {
  const sessionId = await newSession();
  const photo = photoBytes ? await validateImageBytes(photoBytes) : null;
  const { cardId } = await createAICardDraft(
    { description, recipientName: "Awa", recipientType: "SOEUR", language: "fr", photoMode: photo ? "artistic" : "none" },
    photo,
    sessionId,
    deps,
  );

  const started = Date.now();
  let concept: CardConcept;
  try {
    ({ concept } = await generateConceptForCard(cardId, sessionId, { regenerate: false }, deps));
  } catch (error) {
    if (error instanceof AIServiceError && error.code === "PROVIDER_QUOTA") quotaExhausted = true;
    throw error;
  }
  const seconds = ((Date.now() - started) / 1000).toFixed(1);
  print(concept, seconds, label);
  checkConcept(concept, label);

  const bgStart = Date.now();
  const bg = await generateBackgroundForCard(cardId, sessionId, { force: false }, deps);
  const gen = await prisma.aIGeneration.findFirstOrThrow({ where: { cardId, kind: AIGenerationKind.BACKGROUND_IMAGE }, orderBy: { createdAt: "desc" } });
  const bgFile = await getOwnedAssetFile(cardId, bg.assetId, sessionId, deps);
  assert.ok(bgFile);
  const preview = await renderCardPreview(cardId, sessionId, deps);

  const slug = label.replace(/\W+/g, "-").toLowerCase();
  await mkdir(outDir, { recursive: true });
  await writeFile(path.join(outDir, `${slug}-concept.json`), JSON.stringify(concept, null, 2));
  await writeFile(path.join(outDir, `${slug}-background.jpg`), bgFile.bytes);
  await writeFile(path.join(outDir, `${slug}-preview.png`), preview);
  console.log(`\n[cloudflare] ${((Date.now() - bgStart) / 1000).toFixed(1)} s · prompt ${gen.prompt.length} car.\n${gen.prompt}`);
  console.log(`[fichiers] ${outDir}/${slug}-{concept.json,background.jpg,preview.png}`);

  if (photo) {
    assert.ok(concept.photoAnalysis, "analyse de la photo présente");
    assert.ok(concept.artDirection.photoPlacement, "placement de la photo proposé");
    assert.match(gen.prompt, /no people, no faces/);
    const asset = await prisma.cardAsset.findFirstOrThrow({ where: { cardId, kind: CardAssetKind.PERSONAL_PHOTO } });
    const stored = await getOwnedAssetFile(cardId, asset.id, sessionId, deps);
    assert.ok(stored?.bytes.equals(photoBytes!), "photo originale conservée octet pour octet");
  } else {
    assert.equal(concept.photoAnalysis, null);
  }
  assert.equal((await sharp(preview).metadata()).width, 900);
}

before(async () => {
  if (!hasKeys) return;
  deps = {
    text: createGeminiGenerator(),
    image: createCloudflareImageGenerator(),
    storage: createLocalStorage(path.join(outDir, "storage-" + Date.now())),
  };
});

after(async () => {
  const cards = await prisma.card.findMany({ where: { guestSessionId: { in: sessionIds } }, select: { id: true } });
  const ids = cards.map((c) => c.id);
  await prisma.aIGeneration.deleteMany({ where: { cardId: { in: ids } } });
  await prisma.cardAsset.deleteMany({ where: { cardId: { in: ids } } });
  await prisma.card.deleteMany({ where: { id: { in: ids } } });
  await prisma.guestSession.deleteMany({ where: { id: { in: sessionIds } } });
  await prisma.$disconnect();
});

describe("Parcours réel complet", () => {
  it("sans photo : anniversaire de la grande sœur", { skip: !hasKeys, timeout: 600_000 }, async () => {
    await runFlow(
      "sans photo",
      "Je veux souhaiter joyeux anniversaire à ma grande sœur. Elle m'a beaucoup soutenue dans les moments difficiles. Je veux quelque chose de touchant, mais pas trop long.",
      null,
    );
  });

  it("avec photo personnelle et composition artistique", { skip: !hasKeys || !photoPath, timeout: 600_000 }, async (t) => {
    if (quotaExhausted) return t.skip("quota Gemini épuisé : test reporté");
    await runFlow(
      "avec photo",
      "Anniversaire de ma sœur Awa qui adore la nature et les fleurs des champs. Je veux une carte lumineuse et douce avec sa photo, un message sincère et assez court.",
      await readFile(photoPath!),
    );
  });
});
