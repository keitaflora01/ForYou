import { z } from "zod";

/**
 * Structure du `baseDesign` d'un modèle, validée côté serveur.
 * Compatible avec l'éditeur actuel : couleurs de fond et de texte (initialisation de la carte),
 * message par défaut, police et disposition. La carte en copie un instantané (designSnapshot).
 */
const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Couleur hexadécimale attendue (#RRGGBB).");

export const TEMPLATE_FONTS = ["serif", "sans", "script", "handwritten"] as const;
export const TEMPLATE_LAYOUTS = ["centered", "top", "bottom"] as const;

export const baseDesignSchema = z.object({
  version: z.literal(1),
  backgroundColor: hex,
  textColor: hex,
  accentColor: hex,
  fontFamily: z.enum(TEMPLATE_FONTS),
  layout: z.enum(TEMPLATE_LAYOUTS),
  defaultMessage: z.string().trim().max(500).optional(),
});
export type BaseDesign = z.infer<typeof baseDesignSchema>;

export const DEFAULT_BASE_DESIGN: BaseDesign = {
  version: 1,
  backgroundColor: "#fff7ed",
  textColor: "#292524",
  accentColor: "#15803d",
  fontFamily: "serif",
  layout: "centered",
};

/** Lecture tolérante d'un design existant (anciens enregistrements éventuellement incomplets). */
export function readBaseDesign(value: unknown): BaseDesign {
  const parsed = baseDesignSchema.safeParse(value);
  if (parsed.success) return parsed.data;
  const partial = baseDesignSchema.partial().safeParse(value);
  return { ...DEFAULT_BASE_DESIGN, ...(partial.success ? partial.data : {}), version: 1 };
}
