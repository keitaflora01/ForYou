import { z } from "zod";

/** Schémas des sorties IA : envoyés à Gemini (sortie structurée) puis revalidés côté serveur. */

const hexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/).describe("Couleur hexadécimale #RRGGBB");
const fraction = z.number().min(0).max(1);

export const SUPPORTED_LANGUAGES = {
  fr: "français",
  en: "anglais",
  es: "espagnol",
  pt: "portugais",
  de: "allemand",
  it: "italien",
  ar: "arabe",
} as const;
export type SupportedLanguage = keyof typeof SUPPORTED_LANGUAGES;
export const languageSchema = z.enum(Object.keys(SUPPORTED_LANGUAGES) as [SupportedLanguage, ...SupportedLanguage[]]);

export const PHOTO_MODES = ["none", "photo", "artistic"] as const;
export type PhotoMode = (typeof PHOTO_MODES)[number];

export const FONT_CHOICES = ["serif", "sans", "script", "handwritten"] as const;
export const TEXT_ZONES = ["top", "center", "bottom"] as const;
export const PHOTO_SHAPES = ["rect", "rounded", "circle", "arch"] as const;

// ---------- Analyse d'une image de référence ----------

export const referenceAnalysisSchema = z.object({
  occasionCategories: z.array(z.string().min(2).max(40)).min(1).max(5)
    .describe("Occasions adaptées, en français minuscule : anniversaire, mariage, amour, félicitations, remerciements, condoléances, professionnel, fêtes, noël, nouvel an, naissance, autre…"),
  styles: z.array(z.string().min(2).max(40)).min(1).max(6)
    .describe("Styles artistiques en français minuscule : minimaliste, aquarelle, floral, papier découpé, éditorial, festif, premium…"),
  composition: z.string().min(10).max(500),
  palette: z.array(z.object({ hex: hexColor, name: z.string().max(40) })).min(2).max(7),
  textures: z.array(z.string().max(80)).max(6),
  typographyLayout: z.string().min(10).max(400).describe("Disposition des zones de texte, hiérarchie, alignement (sans recopier le texte)"),
  illustrations: z.array(z.string().max(120)).max(8),
  decorations: z.array(z.string().max(120)).max(8),
  mood: z.string().min(3).max(200),
  professionalTouches: z.array(z.string().max(160)).min(1).max(6)
    .describe("Ce qui rend la carte professionnelle et naturelle"),
  designPrinciples: z.array(z.string().max(200)).min(2).max(6)
    .describe("Principes transférables à une création originale (pas de copie)"),
  summary: z.string().min(10).max(320),
});
export type ReferenceAnalysis = z.infer<typeof referenceAnalysisSchema>;

// ---------- Concept complet d'une carte ----------

export const understandingSchema = z.object({
  occasion: z.string().min(2).max(80),
  occasionCategory: z.string().min(2).max(40),
  recipient: z.string().min(1).max(120),
  relationship: z.string().min(1).max(120),
  desiredTone: z.string().min(1).max(80),
  emotions: z.array(z.string().max(40)).min(1).max(6),
  keyDetails: z.array(z.string().max(160)).max(6).describe("Détails concrets de la description à honorer"),
  culturalContext: z.string().max(240),
});

export const textVariantSchema = z.object({
  style: z.enum(["emotional", "elegant", "simple"]),
  title: z.string().min(1).max(60),
  mainMessage: z.string().min(1).max(420),
  closingMessage: z.string().min(1).max(120),
  tone: z.string().min(1).max(60),
  language: z.string().min(2).max(10),
  shortDescription: z.string().min(1).max(160),
});
export type TextVariant = z.infer<typeof textVariantSchema>;

export const photoAnalysisSchema = z.object({
  subjectDescription: z.string().max(240).describe("Description neutre du contenu, sans identifier la personne"),
  subjectPosition: z.string().max(120),
  dominantColors: z.array(hexColor).min(1).max(5),
  lighting: z.string().max(120),
  focusX: fraction.describe("Centre d'intérêt horizontal (0 = gauche, 1 = droite) pour le cadrage"),
  focusY: fraction.describe("Centre d'intérêt vertical (0 = haut, 1 = bas)"),
  integrationAdvice: z.string().max(300),
});
export type PhotoAnalysis = z.infer<typeof photoAnalysisSchema>;

export const photoPlacementSchema = z.object({
  x: fraction.describe("Centre horizontal de la photo sur la carte (0..1)"),
  y: fraction.describe("Centre vertical de la photo sur la carte (0..1)"),
  width: z.number().min(0.2).max(0.9).describe("Largeur relative à la carte"),
  shape: z.enum(PHOTO_SHAPES),
  rotation: z.number().min(-12).max(12),
});
export type PhotoPlacement = z.infer<typeof photoPlacementSchema>;

export const artDirectionSchema = z.object({
  concept: z.string().min(10).max(400),
  mood: z.string().min(3).max(200),
  palette: z.array(z.object({ hex: hexColor, name: z.string().max(40), role: z.string().max(40) })).min(3).max(6),
  graphicStyle: z.string().min(3).max(160),
  composition: z.string().min(10).max(500),
  subjectPlacement: z.string().max(240),
  textZone: z.enum(TEXT_ZONES).describe("Zone laissée libre pour le texte rendu par ForYou"),
  textZoneDescription: z.string().max(240),
  decorativeElements: z.array(z.string().max(120)).max(8),
  textures: z.array(z.string().max(100)).max(5),
  avoid: z.array(z.string().max(120)).max(10),
  referenceInspirations: z.array(z.object({ referenceId: z.string().max(40), principle: z.string().max(200) })).max(4),
  suggestedTextColor: hexColor,
  suggestedOverlayColor: hexColor.describe("Couleur de voile pour la lisibilité du texte"),
  suggestedFont: z.enum(FONT_CHOICES),
  photoPlacement: photoPlacementSchema.nullable(),
  imagePrompt: z.string().min(40).max(1700)
    .describe("Prompt anglais pour FLUX : décor uniquement, sans texte, sans personne de la photo"),
});
export type ArtDirection = z.infer<typeof artDirectionSchema>;

export const cardConceptSchema = z.object({
  understanding: understandingSchema,
  variants: z.array(textVariantSchema).length(3),
  photoAnalysis: photoAnalysisSchema.nullable(),
  artDirection: artDirectionSchema,
});
export type CardConcept = z.infer<typeof cardConceptSchema>;

/** Variante du schéma pour l'API Gemini : on retire les mots-clés non pris en charge (pattern…). */
export function toGeminiJsonSchema(schema: z.ZodType): Record<string, unknown> {
  const json = z.toJSONSchema(schema, { target: "draft-2020-12" }) as Record<string, unknown>;
  const strip = (node: unknown): unknown => {
    if (Array.isArray(node)) return node.map(strip);
    if (!node || typeof node !== "object") return node;
    const out: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(node)) {
      if (key === "pattern" || key === "$schema") continue;
      out[key] = strip(value);
    }
    return out;
  };
  return strip(json) as Record<string, unknown>;
}

// ---------- Personnalisation d'une carte IA (stockée dans Card.customization) ----------

export const aiCustomizationSchema = z.object({
  kind: z.literal("ai-v1"),
  backgroundColor: hexColor,
  textColor: hexColor,
  brief: z.object({
    description: z.string().min(10).max(1500),
    language: languageSchema,
    photoMode: z.enum(PHOTO_MODES),
    stylePreference: z.string().max(80).optional(),
  }),
  text: z.object({
    title: z.string().max(60),
    mainMessage: z.string().max(500),
    closingMessage: z.string().max(120),
  }),
  selectedVariant: z.number().int().min(0).max(2),
  font: z.enum(FONT_CHOICES),
  textZone: z.enum(TEXT_ZONES),
  overlayOpacity: z.number().min(0).max(0.85),
  backgroundAssetId: z.string().max(40).nullable(),
  photo: z.object({
    assetId: z.string().max(40),
    x: fraction,
    y: fraction,
    width: z.number().min(0.15).max(0.95),
    shape: z.enum(PHOTO_SHAPES),
    rotation: z.number().min(-15).max(15),
    focusX: fraction,
    focusY: fraction,
    visible: z.boolean(),
  }).nullable(),
});
export type AICustomization = z.infer<typeof aiCustomizationSchema>;
