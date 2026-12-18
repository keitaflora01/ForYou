import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import { after, before, describe, it } from "node:test";
import { AIGenerationKind, CardAssetKind, GenerationStatus } from "@/generated/prisma/enums";
import { validateImageBytes } from "@/lib/image-validation";
import { prisma } from "@/lib/prisma";
import { createLocalStorage } from "@/lib/storage";
import {
  createAICardDraft,
  generateBackgroundForCard,
  generateConceptForCard,
  getAICardForEditor,
  getOwnedAssetFile,
  renderCardPreview,
  saveAICardEdits,
  type AIDeps,
} from "@/services/ai/ai-card-orchestrator.service";
import { AIServiceError } from "@/services/ai/errors";
import { fakeImageGenerator, fakeTextGenerator, sampleConcept, solidImage, tempDir } from "../helpers/fixtures";

/**
 * Tests d'intégration : base PostgreSQL réelle + fournisseurs IA simulés.
 * Ne crée que ses propres sessions/cartes et les supprime à la fin (aucune autre donnée touchée).
 */

const sessionIds: string[] = [];
let deps: AIDeps;
let textCalls: ReturnType<typeof fakeTextGenerator>;
let imageCalls: ReturnType<typeof fakeImageGenerator>;
let failImage = false;

async function newSession() {
  const s = await prisma.guestSession.create({
    data: { tokenHash: createHash("sha256").update(randomBytes(32)).digest("hex"), expiresAt: new Date(Date.now() + 86_400_000) },
  });
  sessionIds.push(s.id);
  return s.id;
}

const input = (photoMode: "none" | "photo" | "artistic") => ({
  description: "Je veux souhaiter joyeux anniversaire à ma grande sœur. Elle m'a beaucoup soutenue dans les moments difficiles. Touchant mais pas trop long.",
  recipientName: "Awa",
  recipientType: "SOEUR" as const,
  language: "fr" as const,
  photoMode,
});

before(async () => {
  textCalls = fakeTextGenerator((req) => sampleConcept({ withPhoto: req.parts.some((p) => "inlineData" in p) }));
  imageCalls = fakeImageGenerator(async () => {
    if (failImage) throw new AIServiceError("PROVIDER_ERROR", undefined, { cause: { status: 500 } });
    return solidImage("#c8643b", 1024, 1024);
  });
  deps = { text: textCalls.generator, image: imageCalls.generator, storage: createLocalStorage(await tempDir("int-storage")) };
  process.env.AI_SESSION_IMAGES_PER_DAY = "3";
  process.env.AI_SESSION_CONCEPTS_PER_DAY = "5";
});

after(async () => {
  const cards = await prisma.card.findMany({ where: { guestSessionId: { in: sessionIds } }, select: { id: true } });
  const cardIds = cards.map((c) => c.id);
  await prisma.aIGeneration.deleteMany({ where: { cardId: { in: cardIds } } });
  await prisma.cardAsset.deleteMany({ where: { cardId: { in: cardIds } } });
  await prisma.card.deleteMany({ where: { id: { in: cardIds } } });
  await prisma.guestSession.deleteMany({ where: { id: { in: sessionIds } } });
  await prisma.$disconnect();
});

describe("Parcours carte IA (DB réelle, fournisseurs simulés)", () => {
  it("6. crée une carte sans photo : concept, textes appliqués, décor stocké, statuts suivis", async () => {
    const sessionId = await newSession();
    const { cardId } = await createAICardDraft(input("none"), null, sessionId, deps);
    await generateConceptForCard(cardId, sessionId, { regenerate: false }, deps);

    const card = await prisma.card.findUniqueOrThrow({ where: { id: cardId } });
    assert.equal(card.origin, "AI");
    assert.equal(card.title, "À toi, ma grande sœur", "la variante émotionnelle est appliquée");
    assert.match(card.customMessage, /Tu m’as tenue debout/);

    const bg = await generateBackgroundForCard(cardId, sessionId, { force: false }, deps);
    assert.equal(bg.reused, false);
    const asset = await prisma.cardAsset.findUniqueOrThrow({ where: { id: bg.assetId } });
    assert.equal(asset.kind, CardAssetKind.AI_BACKGROUND);
    const stored = await getOwnedAssetFile(cardId, asset.id, sessionId, deps);
    assert.ok(stored && (await validateImageBytes(stored.bytes, 15e6)).width === 1024);

    const gens = await prisma.aIGeneration.findMany({ where: { cardId }, orderBy: { createdAt: "asc" } });
    assert.deepEqual(gens.map((g) => [g.kind, g.status]), [[AIGenerationKind.CARD_CONCEPT, GenerationStatus.COMPLETED], [AIGenerationKind.BACKGROUND_IMAGE, GenerationStatus.COMPLETED]]);
    assert.ok(gens[1].resultImageKey && gens[1].completedAt);
    assert.match(gens[1].prompt, /without any lettering/);

    // Simple actualisation : pas de nouvel appel au générateur d'images.
    const before = imageCalls.prompts.length;
    const again = await generateBackgroundForCard(cardId, sessionId, { force: false }, deps);
    assert.equal(again.reused, true);
    assert.equal(imageCalls.prompts.length, before);
    const conceptAgain = await generateConceptForCard(cardId, sessionId, { regenerate: false }, deps);
    assert.equal(conceptAgain.reused, true);

    const editor = await getAICardForEditor(cardId, sessionId);
    assert.equal(editor?.variants.length, 3);
    const preview = await renderCardPreview(cardId, sessionId, deps);
    assert.ok(preview.length > 1000);
  });

  it("7 & 8. crée une carte avec photo : photo originale conservée octet pour octet, jamais envoyée au générateur d'images", async () => {
    const sessionId = await newSession();
    const photoBytes = await solidImage("#1e5aa0", 900, 1200);
    const photo = await validateImageBytes(photoBytes);
    const { cardId } = await createAICardDraft(input("artistic"), photo, sessionId, deps);
    const callsBefore = textCalls.calls.length;
    await generateConceptForCard(cardId, sessionId, { regenerate: false }, deps);

    const sent = textCalls.calls[callsBefore];
    assert.equal(sent.parts.filter((p) => "inlineData" in p).length, 1, "Gemini analyse la photo");

    const asset = await prisma.cardAsset.findFirstOrThrow({ where: { cardId, kind: CardAssetKind.PERSONAL_PHOTO } });
    assert.equal(asset.sha256, photo.sha256);
    assert.ok(asset.analysis, "analyse de la photo enregistrée");
    const stored = await getOwnedAssetFile(cardId, asset.id, sessionId, deps);
    assert.ok(stored?.bytes.equals(photoBytes), "octets identiques à l'original");

    const card = await getAICardForEditor(cardId, sessionId);
    assert.equal(card?.customization.photo?.shape, "arch", "placement proposé par la direction artistique");
    assert.equal(card?.customization.photo?.assetId, asset.id);

    await generateBackgroundForCard(cardId, sessionId, { force: false }, deps);
    const prompt = imageCalls.prompts.at(-1)!;
    assert.match(prompt, /no people, no faces/);
    assert.doesNotMatch(prompt, /souriante|smiling person/i);
  });

  it("photo exigée si l'option photo est choisie", async () => {
    const sessionId = await newSession();
    await assert.rejects(createAICardDraft(input("photo"), null, sessionId, deps), (e: unknown) => e instanceof AIServiceError && e.code === "INVALID_INPUT");
  });

  it("12. erreur fournisseur : génération marquée FAILED, erreur contrôlée", async () => {
    const sessionId = await newSession();
    const { cardId } = await createAICardDraft(input("none"), null, sessionId, deps);
    await generateConceptForCard(cardId, sessionId, { regenerate: false }, deps);
    failImage = true;
    try {
      await assert.rejects(generateBackgroundForCard(cardId, sessionId, { force: true }, deps), (e: unknown) => e instanceof AIServiceError && e.code === "PROVIDER_ERROR");
    } finally {
      failImage = false;
    }
    const gen = await prisma.aIGeneration.findFirstOrThrow({ where: { cardId, kind: AIGenerationKind.BACKGROUND_IMAGE } });
    assert.equal(gen.status, GenerationStatus.FAILED);
    assert.equal(gen.errorMessage, "PROVIDER_ERROR");
  });

  it("11. limite par session atteinte : message clair, aucun appel au fournisseur", async () => {
    const sessionId = await newSession();
    const { cardId } = await createAICardDraft(input("none"), null, sessionId, deps);
    await generateConceptForCard(cardId, sessionId, { regenerate: false }, deps);
    for (let i = 0; i < 3; i++) await generateBackgroundForCard(cardId, sessionId, { force: true }, deps);
    const before = imageCalls.prompts.length;
    await assert.rejects(generateBackgroundForCard(cardId, sessionId, { force: true }, deps), (e: unknown) => {
      assert.ok(e instanceof AIServiceError);
      assert.equal(e.code, "SESSION_LIMIT");
      assert.match(e.userMessage, /limite de générations IA/);
      return true;
    });
    assert.equal(imageCalls.prompts.length, before);
  });

  it("13. une session anonyme ne peut ni lire, ni générer, ni modifier la carte d'une autre", async () => {
    const owner = await newSession();
    const intruder = await newSession();
    const photo = await validateImageBytes(await solidImage("#808080", 600, 600));
    const { cardId } = await createAICardDraft(input("photo"), photo, owner, deps);
    await generateConceptForCard(cardId, owner, { regenerate: false }, deps);
    const asset = await prisma.cardAsset.findFirstOrThrow({ where: { cardId } });
    const notFound = (e: unknown) => e instanceof AIServiceError && e.code === "NOT_FOUND";

    assert.equal(await getAICardForEditor(cardId, intruder), null);
    assert.equal(await getOwnedAssetFile(cardId, asset.id, intruder, deps), null);
    await assert.rejects(generateConceptForCard(cardId, intruder, { regenerate: true }, deps), notFound);
    await assert.rejects(generateBackgroundForCard(cardId, intruder, { force: true }, deps), notFound);
    await assert.rejects(renderCardPreview(cardId, intruder, deps), notFound);
    const editor = await getAICardForEditor(cardId, owner);
    await assert.rejects(saveAICardEdits(cardId, intruder, { recipientName: "x", recipientType: "AMI", customization: editor!.customization }), notFound);

    // Le propriétaire ne peut pas non plus rattacher un fichier d'une autre carte.
    const other = await createAICardDraft(input("photo"), photo, intruder, deps);
    const foreign = await prisma.cardAsset.findFirstOrThrow({ where: { cardId: other.cardId } });
    const hijack = { ...editor!.customization, photo: { ...editor!.customization.photo!, assetId: foreign.id } };
    await assert.rejects(saveAICardEdits(cardId, owner, { recipientName: "Awa", recipientType: "SOEUR", customization: hijack }), (e: unknown) => e instanceof AIServiceError && e.code === "INVALID_INPUT");
  });

  it("l'éditeur enregistre les textes modifiés (le brief ne peut pas être altéré)", async () => {
    const sessionId = await newSession();
    const { cardId } = await createAICardDraft(input("none"), null, sessionId, deps);
    await generateConceptForCard(cardId, sessionId, { regenerate: false }, deps);
    const editor = (await getAICardForEditor(cardId, sessionId))!;
    await saveAICardEdits(cardId, sessionId, {
      recipientName: "Awa D.",
      recipientType: "SOEUR",
      customization: { ...editor.customization, text: { title: "Pour toi", mainMessage: "Mon message à moi.", closingMessage: "Bises" }, brief: { ...editor.customization.brief, description: "piratage du brief" } },
    });
    const card = await prisma.card.findUniqueOrThrow({ where: { id: cardId } });
    assert.equal(card.title, "Pour toi");
    assert.equal(card.customMessage, "Mon message à moi.");
    assert.equal(card.recipientName, "Awa D.");
    assert.doesNotMatch(JSON.stringify(card.customization), /piratage/);
  });
});
