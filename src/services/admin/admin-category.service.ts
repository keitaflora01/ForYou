import "server-only";

import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { AdminError, enumParam, pageFrom, paginate, param, slugify, slugSchema, type SearchParams } from "./admin-common";

export const categoryInputSchema = z.object({
  name: z.string().trim().min(2, "Le nom doit contenir au moins 2 caractères.").max(80),
  slug: z.string().trim().max(80).optional(),
  description: z.string().trim().max(500).optional(),
  position: z.coerce.number().int().min(0).max(9999),
  isActive: z.boolean(),
});
export type CategoryInput = z.infer<typeof categoryInputSchema>;

export async function listCategories(params: SearchParams, pageSize: number) {
  const q = param(params, "q");
  const status = enumParam(params, "status", ["active", "inactive"] as const);
  const page = pageFrom(params);
  const where: Prisma.CategoryWhereInput = {
    ...(q ? { OR: [{ name: { contains: q, mode: "insensitive" } }, { slug: { contains: q, mode: "insensitive" } }] } : {}),
    ...(status ? { isActive: status === "active" } : {}),
  };
  const [items, total] = await prisma.$transaction([
    prisma.category.findMany({
      where,
      orderBy: [{ position: "asc" }, { name: "asc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: { _count: { select: { templates: true } } },
    }),
    prisma.category.count({ where }),
  ]);
  return paginate(items, total, page, pageSize);
}

export function listCategoryOptions() {
  return prisma.category.findMany({ orderBy: [{ position: "asc" }, { name: "asc" }], select: { id: true, name: true, isActive: true } });
}

export async function getCategoryForAdmin(id: string) {
  const category = await prisma.category.findUnique({
    where: { id },
    include: {
      templates: { orderBy: { position: "asc" }, select: { id: true, title: true, slug: true, isActive: true, _count: { select: { cards: true } } } },
    },
  });
  return category;
}

async function resolveSlug(input: CategoryInput, excludeId?: string) {
  const slug = slugSchema.parse(input.slug ? input.slug : slugify(input.name));
  const clash = await prisma.category.findFirst({ where: { slug, ...(excludeId ? { NOT: { id: excludeId } } : {}) }, select: { id: true } });
  if (clash) throw new AdminError(`Le slug « ${slug} » est déjà utilisé par une autre catégorie.`);
  return slug;
}

export async function createCategory(raw: CategoryInput, imageKey: string | null) {
  const input = categoryInputSchema.parse(raw);
  const slug = await resolveSlug(input);
  return prisma.category.create({
    data: { name: input.name, slug, description: input.description || null, position: input.position, isActive: input.isActive, imageKey },
    select: { id: true, slug: true },
  });
}

export async function updateCategory(id: string, raw: CategoryInput, image: { key: string | null; remove: boolean }) {
  const input = categoryInputSchema.parse(raw);
  const existing = await prisma.category.findUnique({ where: { id }, select: { id: true } });
  if (!existing) throw new AdminError("Catégorie introuvable.");
  const slug = await resolveSlug(input, id);
  return prisma.category.update({
    where: { id },
    data: {
      name: input.name, slug, description: input.description || null, position: input.position, isActive: input.isActive,
      ...(image.key ? { imageKey: image.key } : image.remove ? { imageKey: null } : {}),
    },
    select: { id: true, slug: true },
  });
}

export async function setCategoryActive(id: string, isActive: boolean) {
  const updated = await prisma.category.updateMany({ where: { id }, data: { isActive } });
  if (updated.count === 0) throw new AdminError("Catégorie introuvable.");
}

/**
 * Suppression sécurisée : jamais de suppression en cascade des modèles ni des cartes.
 * - catégorie vide : suppression ;
 * - catégorie utilisée : refus, sauf réaffectation explicite de ses modèles vers une autre catégorie.
 */
export async function deleteCategory(id: string, reassignToId?: string) {
  return prisma.$transaction(async (tx) => {
    const category = await tx.category.findUnique({ where: { id }, include: { _count: { select: { templates: true } } } });
    if (!category) throw new AdminError("Catégorie introuvable.");
    const used = category._count.templates;
    if (used > 0) {
      if (!reassignToId) {
        throw new AdminError(`Cette catégorie contient ${used} modèle(s). Désactivez-la ou réaffectez ses modèles avant de la supprimer.`);
      }
      if (reassignToId === id) throw new AdminError("Choisissez une autre catégorie de destination.");
      const target = await tx.category.findUnique({ where: { id: reassignToId }, select: { id: true } });
      if (!target) throw new AdminError("Catégorie de destination introuvable.");
      await tx.template.updateMany({ where: { categoryId: id }, data: { categoryId: reassignToId } });
    }
    await tx.category.delete({ where: { id } });
    return { reassigned: used };
  });
}
