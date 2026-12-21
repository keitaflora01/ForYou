import "server-only";

import { z } from "zod";
import { prisma } from "@/lib/prisma";

/**
 * Paramètres NON sensibles de la plateforme. Les clés API et le tarif (100 FCFA)
 * ne sont volontairement pas modifiables ici.
 */
export const platformSettingsSchema = z.object({
  siteName: z.string().trim().min(2, "2 caractères minimum.").max(60),
  siteDescription: z.string().trim().max(300),
  /** Affiche le nombre de modèles à côté de chaque catégorie sur /modeles. */
  showTemplateCount: z.boolean(),
  /** Nombre de lignes par page dans les tableaux d'administration. */
  adminPageSize: z.number().int().min(5).max(100),
  /** Statut proposé par défaut lors de la création d'un modèle / d'une catégorie. */
  newTemplatesActiveByDefault: z.boolean(),
  newCategoriesActiveByDefault: z.boolean(),
});
export type PlatformSettings = z.infer<typeof platformSettingsSchema>;

export const DEFAULT_SETTINGS: PlatformSettings = {
  siteName: "ForYou",
  siteDescription: "Créez des cartes personnalisées pour les personnes qui comptent.",
  showTemplateCount: true,
  adminPageSize: 20,
  newTemplatesActiveByDefault: false,
  newCategoriesActiveByDefault: true,
};

const KEY = "platform";

/** Tarif fixe d'une carte : affiché pour information, non modifiable depuis l'interface. */
export const CARD_PRICE = { amount: 100, currency: "XAF", label: "100 FCFA" } as const;

export async function getPlatformSettings(): Promise<PlatformSettings> {
  const row = await prisma.platformSetting.findUnique({ where: { key: KEY } });
  const parsed = platformSettingsSchema.partial().safeParse(row?.value ?? {});
  return { ...DEFAULT_SETTINGS, ...(parsed.success ? parsed.data : {}) };
}

export async function updatePlatformSettings(input: PlatformSettings, updatedBy: string) {
  const value = platformSettingsSchema.parse(input);
  await prisma.platformSetting.upsert({
    where: { key: KEY },
    create: { key: KEY, value, updatedBy },
    update: { value, updatedBy },
  });
  return value;
}
