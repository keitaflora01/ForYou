import "server-only";

import type { Prisma } from "@/generated/prisma/client";
import { AIGenerationKind, DownloadFormat, GenerationStatus, PaymentStatus, UserRole } from "@/generated/prisma/enums";
import { prisma } from "@/lib/prisma";
import { dateRange, enumParam, pageFrom, paginate, param, type SearchParams } from "./admin-common";

/** Consultation (lecture seule) : téléchargements, sessions, utilisateurs, paiements, générations IA. */

// ---------- Téléchargements ----------

export async function listDownloads(params: SearchParams, pageSize: number) {
  const q = param(params, "q");
  const format = enumParam(params, "format", Object.values(DownloadFormat));
  const range = dateRange(params);
  const page = pageFrom(params);
  const where: Prisma.DownloadWhereInput = {
    ...(q ? { OR: [{ cardId: { contains: q } }, { card: { title: { contains: q, mode: "insensitive" } } }] } : {}),
    ...(format ? { format } : {}),
    ...(range ? { downloadedAt: range } : {}),
  };
  const [items, total] = await prisma.$transaction([
    prisma.download.findMany({
      where, orderBy: { downloadedAt: "desc" }, skip: (page - 1) * pageSize, take: pageSize,
      include: { card: { select: { id: true, title: true, payments: { select: { status: true } } } } },
    }),
    prisma.download.count({ where }),
  ]);
  return paginate(items, total, page, pageSize);
}

export function getDownloadForAdmin(id: string) {
  return prisma.download.findUnique({
    where: { id },
    include: {
      card: { select: { id: true, title: true, origin: true, unlockedAt: true, payments: { orderBy: { createdAt: "desc" }, select: { id: true, txRef: true, status: true, paidAt: true, amount: true, currency: true } } } },
      guestSession: { select: { id: true, createdAt: true, lastSeenAt: true } },
    },
  });
}

// ---------- Sessions anonymes ----------

export async function listGuestSessions(params: SearchParams, pageSize: number) {
  const q = param(params, "q");
  const state = enumParam(params, "state", ["active", "expired", "revoked"] as const);
  const page = pageFrom(params);
  const now = new Date();
  const where: Prisma.GuestSessionWhereInput = {
    ...(q ? { id: { contains: q } } : {}),
    ...(state === "active" ? { revokedAt: null, expiresAt: { gt: now } } : {}),
    ...(state === "expired" ? { revokedAt: null, expiresAt: { lte: now } } : {}),
    ...(state === "revoked" ? { revokedAt: { not: null } } : {}),
  };
  const [items, total] = await prisma.$transaction([
    prisma.guestSession.findMany({
      where, orderBy: { lastSeenAt: "desc" }, skip: (page - 1) * pageSize, take: pageSize,
      // tokenHash volontairement exclu : aucun jeton (même haché) n'est exposé.
      select: { id: true, createdAt: true, lastSeenAt: true, expiresAt: true, revokedAt: true, _count: { select: { cards: true, downloads: true } } },
    }),
    prisma.guestSession.count({ where }),
  ]);
  return paginate(items, total, page, pageSize);
}

export function getGuestSessionForAdmin(id: string) {
  return prisma.guestSession.findUnique({
    where: { id },
    select: {
      id: true, createdAt: true, lastSeenAt: true, expiresAt: true, revokedAt: true,
      cards: { orderBy: { createdAt: "desc" }, take: 50, select: { id: true, title: true, origin: true, status: true, createdAt: true, unlockedAt: true } },
      downloads: { orderBy: { downloadedAt: "desc" }, take: 50, select: { id: true, format: true, downloadedAt: true, cardId: true } },
      _count: { select: { cards: true, downloads: true } },
    },
  });
}

// ---------- Utilisateurs enregistrés ----------

export async function listUsers(params: SearchParams, pageSize: number) {
  const q = param(params, "q");
  const role = enumParam(params, "role", Object.values(UserRole));
  const page = pageFrom(params);
  const where: Prisma.UserWhereInput = {
    ...(q ? { OR: [{ email: { contains: q, mode: "insensitive" } }, { name: { contains: q, mode: "insensitive" } }] } : {}),
    ...(role ? { role } : {}),
  };
  const [items, total] = await prisma.$transaction([
    prisma.user.findMany({
      where, orderBy: { createdAt: "desc" }, skip: (page - 1) * pageSize, take: pageSize,
      select: { id: true, email: true, name: true, role: true, isActive: true, lastLoginAt: true, createdAt: true, lockedUntil: true },
    }),
    prisma.user.count({ where }),
  ]);
  return paginate(items, total, page, pageSize);
}

export function getUserForAdmin(id: string) {
  return prisma.user.findUnique({
    where: { id },
    select: {
      id: true, email: true, name: true, role: true, isActive: true, lastLoginAt: true, createdAt: true, lockedUntil: true, failedLoginCount: true,
      sessions: { orderBy: { createdAt: "desc" }, take: 20, select: { id: true, createdAt: true, lastSeenAt: true, expiresAt: true, revokedAt: true, userAgent: true } },
    },
  });
}

// ---------- Paiements ----------

export async function listPayments(params: SearchParams, pageSize: number) {
  const q = param(params, "q");
  const status = enumParam(params, "status", Object.values(PaymentStatus));
  const range = dateRange(params);
  const page = pageFrom(params);
  const where: Prisma.PaymentWhereInput = {
    ...(q ? { OR: [{ txRef: { contains: q, mode: "insensitive" } }, { providerTransactionId: { contains: q, mode: "insensitive" } }, { cardId: { contains: q } }] } : {}),
    ...(status ? { status } : {}),
    ...(range ? { createdAt: range } : {}),
  };
  const [items, total, totals] = await prisma.$transaction([
    prisma.payment.findMany({
      where, orderBy: { createdAt: "desc" }, skip: (page - 1) * pageSize, take: pageSize,
      include: { card: { select: { id: true, title: true } }, _count: { select: { webhookEvents: true } } },
    }),
    prisma.payment.count({ where }),
    prisma.payment.groupBy({ by: ["status"], orderBy: { status: "asc" }, _count: { _all: true }, _sum: { amount: true } }),
  ]);
  return { ...paginate(items, total, page, pageSize), totals };
}

export function getPaymentForAdmin(id: string) {
  return prisma.payment.findUnique({
    where: { id },
    include: {
      card: { select: { id: true, title: true, origin: true, unlockedAt: true } },
      webhookEvents: { orderBy: { receivedAt: "desc" }, select: { id: true, eventType: true, providerEventId: true, signatureVerified: true, processedAt: true, receivedAt: true, payload: true } },
    },
  });
}

// ---------- Générations IA ----------

export async function listAIGenerations(params: SearchParams, pageSize: number) {
  const q = param(params, "q");
  const status = enumParam(params, "status", Object.values(GenerationStatus));
  const kind = enumParam(params, "kind", Object.values(AIGenerationKind));
  const provider = param(params, "provider");
  const range = dateRange(params);
  const page = pageFrom(params);
  const where: Prisma.AIGenerationWhereInput = {
    ...(q ? { OR: [{ cardId: { contains: q } }, { prompt: { contains: q, mode: "insensitive" } }] } : {}),
    ...(status ? { status } : {}),
    ...(kind ? { kind } : {}),
    ...(provider ? { provider } : {}),
    ...(range ? { createdAt: range } : {}),
  };
  const [items, total, byStatus, providers] = await prisma.$transaction([
    prisma.aIGeneration.findMany({
      where, orderBy: { createdAt: "desc" }, skip: (page - 1) * pageSize, take: pageSize,
      select: { id: true, kind: true, provider: true, model: true, status: true, errorMessage: true, createdAt: true, completedAt: true, startedAt: true, resultImageKey: true, cardId: true, prompt: true },
    }),
    prisma.aIGeneration.count({ where }),
    prisma.aIGeneration.groupBy({ by: ["status"], orderBy: { status: "asc" }, _count: { _all: true } }),
    prisma.aIGeneration.findMany({ distinct: ["provider"], select: { provider: true }, orderBy: { provider: "asc" } }),
  ]);
  return { ...paginate(items, total, page, pageSize), byStatus, providers: providers.map((p) => p.provider) };
}

export async function getAIGenerationForAdmin(id: string) {
  const generation = await prisma.aIGeneration.findUnique({
    where: { id },
    include: { card: { select: { id: true, title: true, origin: true } } },
  });
  if (!generation) return null;
  const asset = generation.resultImageKey
    ? await prisma.cardAsset.findFirst({ where: { cardId: generation.cardId, storageKey: generation.resultImageKey }, select: { id: true, width: true, height: true } })
    : null;
  return { ...generation, asset };
}
