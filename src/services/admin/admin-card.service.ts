import "server-only";

import type { Prisma } from "@/generated/prisma/client";
import { CardOrigin, CardStatus, PaymentStatus } from "@/generated/prisma/enums";
import { prisma } from "@/lib/prisma";
import { AdminError, dateRange, enumParam, pageFrom, paginate, param, type SearchParams } from "./admin-common";

export async function listCards(params: SearchParams, pageSize: number) {
  const q = param(params, "q");
  const origin = enumParam(params, "origin", Object.values(CardOrigin));
  const status = enumParam(params, "status", Object.values(CardStatus));
  const categoryId = param(params, "category");
  const unlocked = enumParam(params, "unlocked", ["yes", "no"] as const);
  const created = dateRange(params);
  const page = pageFrom(params);

  const where: Prisma.CardWhereInput = {
    ...(q ? { OR: [{ id: { contains: q } }, { title: { contains: q, mode: "insensitive" } }, { template: { title: { contains: q, mode: "insensitive" } } }] } : {}),
    ...(origin ? { origin } : {}),
    ...(status ? { status } : {}),
    ...(categoryId ? { template: { categoryId } } : {}),
    ...(unlocked ? { unlockedAt: unlocked === "yes" ? { not: null } : null } : {}),
    ...(created ? { createdAt: created } : {}),
  };
  const [items, total] = await prisma.$transaction([
    prisma.card.findMany({
      where, orderBy: { createdAt: "desc" }, skip: (page - 1) * pageSize, take: pageSize,
      select: {
        id: true, title: true, origin: true, status: true, recipientType: true, createdAt: true, unlockedAt: true, guestSessionId: true,
        template: { select: { id: true, title: true, category: { select: { name: true } } } },
      },
    }),
    prisma.card.count({ where }),
  ]);
  return paginate(items, total, page, pageSize);
}

export function getCardForAdmin(id: string) {
  return prisma.card.findUnique({
    where: { id },
    include: {
      template: { select: { id: true, title: true, slug: true, category: { select: { id: true, name: true } } } },
      guestSession: { select: { id: true, createdAt: true, lastSeenAt: true, expiresAt: true, revokedAt: true } },
      aiGenerations: { orderBy: { createdAt: "desc" }, select: { id: true, kind: true, status: true, provider: true, model: true, errorMessage: true, createdAt: true, completedAt: true } },
      payments: { orderBy: { createdAt: "desc" }, select: { id: true, txRef: true, amount: true, currency: true, status: true, createdAt: true, paidAt: true } },
      downloads: { orderBy: { downloadedAt: "desc" }, select: { id: true, format: true, downloadedAt: true } },
      assets: { orderBy: { createdAt: "desc" }, select: { id: true, kind: true, mimeType: true, width: true, height: true, sizeBytes: true, createdAt: true } },
    },
  });
}

/** Un paiement n'est considéré comme réglé que s'il est COMPLETED. */
export function hasCompletedPayment(payments: { status: PaymentStatus }[]) {
  return payments.some((p) => p.status === PaymentStatus.COMPLETED);
}

/**
 * Archivage (modération) : ne supprime rien. Paiements, téléchargements et générations
 * restent intacts ; la carte n'est simplement plus modifiable par son propriétaire.
 */
export async function setCardArchived(id: string, archived: boolean) {
  const card = await prisma.card.findUnique({ where: { id }, select: { status: true } });
  if (!card) throw new AdminError("Carte introuvable.");
  if (archived && card.status === CardStatus.ARCHIVED) return;
  if (!archived && card.status !== CardStatus.ARCHIVED) return;
  await prisma.card.update({ where: { id }, data: { status: archived ? CardStatus.ARCHIVED : CardStatus.DRAFT } });
}
