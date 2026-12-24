import "server-only";

import { CardStatus } from "@/generated/prisma/enums";
import { prisma } from "@/lib/prisma";

export async function getSessionCards(guestSessionId: string) {
  return prisma.card.findMany({
    where: { guestSessionId, status: { not: CardStatus.ARCHIVED } },
    orderBy: { updatedAt: "desc" },
    select: { id: true, title: true, recipientName: true, origin: true, status: true, templateId: true, previewImageKey: true },
  });
}

export async function getSessionDownloads(guestSessionId: string) {
  return prisma.download.findMany({
    where: { guestSessionId },
    orderBy: { downloadedAt: "desc" },
    select: { id: true, format: true, downloadedAt: true, card: { select: { title: true, recipientName: true } } },
  });
}