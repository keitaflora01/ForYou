import "server-only";

import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { RecipientType } from "@/generated/prisma/enums";
import { prisma } from "@/lib/prisma";
import { baseDesignSchema } from "@/services/template-design";
import { AdminError, enumParam, pageFrom, paginate, param, slugify, slugSchema, type SearchParams } from "./admin-common";

export const templateInputSchema = z.object({
  title: z.string().trim().min(2, "Le titre doit contenir au moins 2 caractères.").max(120),
  slug: z.string().trim().max(80).optional(),
  description: z.string().trim().max(1000).optional(),
  categoryId: z.string().trim().min(1, "Choisissez une catégorie."),
  targetAudience: z.enum(Object.values(RecipientType) as [RecipientType, ...RecipientType[]]).nullable(),
  position: z.coerce.number().int().min(0).max(9999),
  isActive: z.boolean(),
  baseDesign: baseDesignSchema,
});
export type TemplateInput = z.infer<typeof templateInputSchema>;

export async function listTemplates(params: SearchParams, pageSize: number) {
  const q = param(params, "q");
  const categoryId = param(params, "category");
  const status = enumParam(params, "status", ["active", "inactive"] as const);
  const page = pageFrom(params);
  const where: Prisma.TemplateWhereInput = {
    ...(q ? { OR: [{ title: { contains: q, mode: "insensitive" } }, { slug: { contains: q, mode: "insensitive" } }] } : {}),
    ...(categoryId ? { categoryId } : {}),
    ...(status ? { isActive: status === "active" } : {}),
  };
  const [items, total] = await prisma.$transaction([
    prisma.template.findMany({
      where,
      orderBy: [{ createdAt: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: { category: { select: { id: true, name: true, isActive: true } }, _count: { select: { cards: true } } },
    }),
    prisma.template.count({ where }),
  ]);
  return paginate(items, total, page, pageSize);
}

export function getTemplateForAdmin(id: string) {
  return prisma.template.findUnique({
    where: { id },
    include: {
      category: { select: { id: true, name: true, slug: true, isActive: true } },
      _count: { select: { cards: true } },
      cards: { orderBy: { createdAt: "desc" }, take: 5, select: { id: true, title: true, status: true, createdAt: true } },
    },
  });
}

async function validateRelations(input: TemplateInput, excludeId?: string) {
  const slug = slugSchema.parse(input.slug ? input.slug : slugify(input.title));
  const [clash, category] = await Promise.all([
    prisma.template.findFirst({ where: { slug, ...(excludeId ? { NOT: { id: excludeId } } : {}) }, select: { id: true } }),
    prisma.category.findUnique({ where: { id: input.categoryId }, select: { id: true } }),
  ]);
  if (clash) throw new AdminError(`Le slug « ${slug} » est déjà utilisé par un autre modèle.`);
  if (!category) throw new AdminError("La catégorie choisie n’existe pas.");
  return slug;
}

export async function createTemplate(raw: TemplateInput, previewImageKey: string) {
  const input = templateInputSchema.parse(raw);
  const slug = await validateRelations(input);
  return prisma.template.create({
    data: {
      title: input.title, slug, description: input.description || null, categoryId: input.categoryId,
      targetAudience: input.targetAudience, position: input.position, isActive: input.isActive,
      baseDesign: input.baseDesign, previewImageKey,
    },
    select: { id: true, slug: true },
  });
}

/** Les cartes déjà créées conservent leur propre designSnapshot : elles ne sont pas affectées. */
export async function updateTemplate(id: string, raw: TemplateInput, newImageKey: string | null) {
  const input = templateInputSchema.parse(raw);
  const existing = await prisma.template.findUnique({ where: { id }, select: { slug: true } });
  if (!existing) throw new AdminError("Modèle introuvable.");
  const slug = await validateRelations(input, id);
  const updated = await prisma.template.update({
    where: { id },
    data: {
      title: input.title, slug, description: input.description || null, categoryId: input.categoryId,
      targetAudience: input.targetAudience, position: input.position, isActive: input.isActive,
      baseDesign: input.baseDesign, ...(newImageKey ? { previewImageKey: newImageKey } : {}),
    },
    select: { id: true, slug: true },
  });
  return { ...updated, previousSlug: existing.slug };
}

export async function setTemplateActive(id: string, isActive: boolean) {
  const updated = await prisma.template.updateMany({ where: { id }, data: { isActive } });
  if (updated.count === 0) throw new AdminError("Modèle introuvable.");
}

/** Suppression uniquement si aucune carte n'a été créée à partir du modèle ; sinon désactivation. */
export async function deleteTemplate(id: string) {
  return prisma.$transaction(async (tx) => {
    const template = await tx.template.findUnique({ where: { id }, include: { _count: { select: { cards: true } } } });
    if (!template) throw new AdminError("Modèle introuvable.");
    if (template._count.cards > 0) {
      throw new AdminError(`${template._count.cards} carte(s) ont été créées avec ce modèle : désactivez-le plutôt que de le supprimer.`);
    }
    await tx.template.delete({ where: { id } });
    return { slug: template.slug };
  });
}
