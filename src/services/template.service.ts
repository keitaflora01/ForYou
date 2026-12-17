
import "server-only";

import { prisma } from "@/lib/prisma";

const templateSelection = {
  id: true,
  title: true,
  slug: true,
  description: true,
  previewImageKey: true,
  targetAudience: true,
  baseDesign: true,
  position: true,
  category: {
    select: {
      id: true,
      name: true,
      slug: true,
    },
  },
} as const;

/**
 * Récupère les modèles actifs du catalogue.
 * Possibilité de filtrer par catégorie.
 */
export async function getActiveTemplates(categorySlug?: string) {
  return prisma.template.findMany({
    where: {
      isActive: true,
      category: {
        isActive: true,
        ...(categorySlug ? { slug: categorySlug } : {}),
      },
    },
    orderBy: [
      { position: "asc" },
      { createdAt: "desc" },
    ],
    select: templateSelection,
  });
}

/**
 * Récupère un modèle actif à partir de son slug.
 */
export async function getTemplateBySlug(slug: string) {
  return prisma.template.findFirst({
    where: {
      slug,
      isActive: true,
      category: {
        isActive: true,
      },
    },
    select: templateSelection,
  });
}
