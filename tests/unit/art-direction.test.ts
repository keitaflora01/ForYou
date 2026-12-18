import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildConceptRequest, buildImagePrompt, generateCardConcept } from "@/services/ai/art-direction.service";
import { analyzeReferenceImage, formatReferenceDigest, selectReferencesForBrief } from "@/services/ai/reference-analysis";
import { referenceAnalysisSchema } from "@/services/ai/schemas";
import { fakeTextGenerator, sampleConcept, sampleReferenceAnalysis, solidImage } from "../helpers/fixtures";
import sharp from "sharp";

const brief = {
  description: "Carte d'anniversaire pour ma sœur, elle adore le jardinage.",
  recipientName: "Awa",
  recipientLabel: "sa sœur",
  language: "fr" as const,
  photoMode: "none" as const,
};

describe("Références artistiques (mock)", () => {
  it("3. analyse une image de référence : image envoyée réduite, analyse validée, original intact", async () => {
    const original = await solidImage("#e3b4a0", 1600, 2000);
    const before = Buffer.from(original);
    const { generator, calls } = fakeTextGenerator(() => sampleReferenceAnalysis());
    const analysis = await analyzeReferenceImage(original, generator);

    assert.ok(referenceAnalysisSchema.safeParse(analysis).success);
    assert.equal(calls.length, 1);
    const imagePart = calls[0].parts.find((p) => "inlineData" in p);
    assert.ok(imagePart && "inlineData" in imagePart);
    const sent = await sharp(Buffer.from(imagePart.inlineData.data, "base64")).metadata();
    assert.ok((sent.width ?? 0) <= 768 && (sent.height ?? 0) <= 768, "copie réduite pour économiser le quota");
    assert.match(calls[0].systemInstruction, /jamais une recette pour copier/);
    assert.ok(original.equals(before), "le fichier de référence n'est pas modifié");
  });

  it("sélectionne les références pertinentes pour la demande", () => {
    const refs = [
      { id: "noel", categories: ["noël"], styles: ["festif"] },
      { id: "anniv", categories: ["anniversaire"], styles: ["aquarelle"] },
      { id: "mariage", categories: ["mariage"], styles: ["élégant"] },
    ];
    const picked = selectReferencesForBrief(refs, "Joyeux anniversaire à ma sœur, style aquarelle", 2);
    assert.equal(picked[0].id, "anniv");
    assert.equal(picked.length, 2);
  });
});

describe("Direction artistique (mock)", () => {
  it("4. construit une direction artistique à partir des références mises en cache (sans renvoyer les images)", async () => {
    const refs = [{ id: "ref_1", path: "cardsModel/a.jpg", categories: ["anniversaire"], styles: ["aquarelle"], analysis: sampleReferenceAnalysis() }];
    const request = buildConceptRequest(brief, refs, null);
    assert.equal(request.parts.filter((p) => "inlineData" in p).length, 0, "aucune image de référence envoyée");
    const text = request.parts.map((p) => ("text" in p ? p.text : "")).join("");
    assert.match(text, /\[ref_1\]/);
    assert.match(text, /un seul point focal/);
    assert.match(request.systemInstruction, /Ne reproduis jamais une carte existante/);
    assert.match(request.systemInstruction, /pas de roses, ballons, dégradés violets/);

    const { generator } = fakeTextGenerator(() => sampleConcept({ referenceIds: ["ref_1", "inventee"] }));
    const concept = await generateCardConcept(brief, refs, null, generator);
    assert.deepEqual(concept.artDirection.referenceInspirations.map((r) => r.referenceId), ["ref_1"], "identifiants inconnus filtrés");
    assert.equal(concept.artDirection.photoPlacement, null);
    assert.equal(concept.photoAnalysis, null);
    assert.equal(formatReferenceDigest([]), "Aucune référence analysée disponible.");
  });

  it("le prompt image interdit le texte, respecte 2048 caractères et protège le visage", () => {
    const art = sampleConcept({ withPhoto: true }).artDirection;
    art.imagePrompt = "x ".repeat(1500).trim().slice(0, 1700);
    const prompt = buildImagePrompt(art, true);
    assert.ok(prompt.length <= 2048);
    assert.match(prompt, /without any lettering/);
    assert.match(prompt, /no people, no faces/);
    const noPhoto = buildImagePrompt(sampleConcept().artDirection, false);
    assert.doesNotMatch(noPhoto, /photograph/);
    assert.match(noPhoto, /lower third/);
  });

  it("avec photo : la photo est envoyée à Gemini et un placement est garanti", async () => {
    const photo = { bytes: await solidImage("#336699"), mimeType: "image/jpeg" };
    const concept = sampleConcept({ withPhoto: true });
    concept.artDirection.photoPlacement = null;
    concept.artDirection.textZone = "center";
    const { generator, calls } = fakeTextGenerator(() => concept);
    const result = await generateCardConcept({ ...brief, photoMode: "artistic" }, [], photo, generator);
    assert.equal(calls[0].parts.filter((p) => "inlineData" in p).length, 1);
    assert.match(calls[0].parts.map((p) => ("text" in p ? p.text : "")).join(""), /COMPOSITION ARTISTIQUE/);
    assert.ok(result.artDirection.photoPlacement);
    assert.notEqual(result.artDirection.textZone, "center", "le texte ne chevauche pas la photo");
  });
});
