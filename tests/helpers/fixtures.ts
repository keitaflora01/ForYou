import { mkdtemp } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import sharp from "sharp";
import type { StructuredGenerator, StructuredRequest } from "@/services/ai/gemini.service";
import type { ImageGenerator } from "@/services/ai/cloudflare-image.service";
import type { CardConcept, ReferenceAnalysis } from "@/services/ai/schemas";

/** Image de test unie (les tests ne s'appuient jamais sur de faux résultats IA en production). */
export async function solidImage(color: string, width = 400, height = 500, format: "jpeg" | "png" = "jpeg") {
  const img = sharp({ create: { width, height, channels: 3, background: color } });
  return format === "png" ? img.png().toBuffer() : img.jpeg({ quality: 92 }).toBuffer();
}

export async function tempDir(prefix: string) {
  return mkdtemp(path.join(os.tmpdir(), `foryou-${prefix}-`));
}

export function sampleConcept(overrides?: { withPhoto?: boolean; referenceIds?: string[] }): CardConcept {
  return {
    understanding: {
      occasion: "anniversaire de la grande sœur",
      occasionCategory: "anniversaire",
      recipient: "grande sœur",
      relationship: "sœur cadette envers sa grande sœur",
      desiredTone: "touchant mais court",
      emotions: ["gratitude", "tendresse"],
      keyDetails: ["soutien dans les moments difficiles"],
      culturalContext: "français courant, tutoiement",
    },
    // Ordre volontairement mélangé : le service doit le normaliser.
    variants: [
      { style: "simple", title: "Joyeux anniversaire", mainMessage: "Merci d’avoir été là quand ça n’allait pas. Je t’aime fort.", closingMessage: "Ta petite sœur", tone: "naturel", language: "xx", shortDescription: "Court et direct" },
      { style: "emotional", title: "À toi, ma grande sœur", mainMessage: "Tu m’as tenue debout quand je n’y arrivais plus. Aujourd’hui c’est ton jour, et je suis fière d’être ta sœur.", closingMessage: "Avec tout mon amour", tone: "touchant", language: "xx", shortDescription: "Souvenirs et gratitude" },
      { style: "elegant", title: "Belle année à toi", mainMessage: "Ton soutien a été une lumière discrète et constante. Que cette nouvelle année te rende un peu de ce que tu donnes.", closingMessage: "Je t’embrasse", tone: "raffiné", language: "xx", shortDescription: "Sobre et soigné" },
    ],
    photoAnalysis: overrides?.withPhoto
      ? { subjectDescription: "une personne souriante en extérieur", subjectPosition: "centre", dominantColors: ["#336699"], lighting: "lumière douce", focusX: 0.5, focusY: 0.4, integrationAdvice: "cadre arrondi en haut" }
      : null,
    artDirection: {
      concept: "Un jardin de papier découpé aux tons terracotta, chaleureux et intime.",
      mood: "chaleureux",
      palette: [
        { hex: "#C8643B", name: "terracotta", role: "principal" },
        { hex: "#F4E9DC", name: "lin", role: "fond" },
        { hex: "#2F4A3A", name: "vert forêt", role: "accent" },
      ],
      graphicStyle: "papier découpé",
      composition: "feuillages en couches sur les bords, centre dégagé",
      subjectPlacement: "haut centré",
      textZone: "bottom",
      textZoneDescription: "tiers inférieur uni",
      decorativeElements: ["feuilles de papier découpé"],
      textures: ["grain de papier"],
      avoid: ["ballons", "roses"],
      referenceInspirations: (overrides?.referenceIds ?? ["unknown-ref"]).map((id) => ({ referenceId: id, principle: "hiérarchie aérée" })),
      suggestedTextColor: "#2F2A26",
      suggestedOverlayColor: "#F4E9DC",
      suggestedFont: "serif",
      photoPlacement: overrides?.withPhoto ? { x: 0.5, y: 0.32, width: 0.5, shape: "arch", rotation: -3 } : null,
      imagePrompt: "Layered paper-cut foliage in terracotta and forest green on warm linen paper, soft studio light, gentle shadows between paper layers.",
    },
  };
}

export function sampleReferenceAnalysis(): ReferenceAnalysis {
  return {
    occasionCategories: ["anniversaire"],
    styles: ["aquarelle", "minimaliste"],
    composition: "Illustration centrée en haut, grand espace blanc en bas.",
    palette: [{ hex: "#F2C6B4", name: "pêche" }, { hex: "#FFFFFF", name: "blanc" }],
    textures: ["papier aquarelle"],
    typographyLayout: "Titre manuscrit centré, message court dessous.",
    illustrations: ["bouquet aquarelle"],
    decorations: ["confettis discrets"],
    mood: "doux et joyeux",
    professionalTouches: ["marges généreuses"],
    designPrinciples: ["un seul point focal", "beaucoup de respiration"],
    summary: "Carte d'anniversaire aquarelle aérée.",
  };
}

/** Générateur structuré factice qui enregistre les requêtes reçues. */
export function fakeTextGenerator(respond: (req: StructuredRequest<unknown>) => unknown | Promise<unknown>) {
  const calls: StructuredRequest<unknown>[] = [];
  const generator: StructuredGenerator = {
    provider: "fake-gemini",
    model: "fake-model",
    async generate<T>(req: StructuredRequest<T>): Promise<T> {
      calls.push(req as StructuredRequest<unknown>);
      const out = await respond(req as StructuredRequest<unknown>);
      return req.schema.parse(out);
    },
  };
  return { generator, calls };
}

export function fakeImageGenerator(make: (prompt: string) => Promise<Buffer>) {
  const prompts: string[] = [];
  const generator: ImageGenerator = {
    provider: "fake-cloudflare",
    model: "fake-flux",
    async generate(prompt) {
      prompts.push(prompt);
      return { bytes: await make(prompt), mimeType: "image/jpeg", model: "fake-flux" };
    },
  };
  return { generator, prompts };
}
