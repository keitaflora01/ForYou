import "server-only";

import { CardOrigin, GenerationStatus, PaymentStatus } from "@/generated/prisma/enums";
import { prisma } from "@/lib/prisma";

/** Statistiques réelles calculées depuis PostgreSQL (aucune donnée fictive). */
export async function getDashboardStats() {
  const now = new Date();
  const [
    categories, activeTemplates, inactiveTemplates, cards, aiCards, templateCards,
    downloads, guestSessions, activeGuestSessions, users, aiCompleted, aiFailed,
  ] = await prisma.$transaction([
    prisma.category.count(),
    prisma.template.count({ where: { isActive: true } }),
    prisma.template.count({ where: { isActive: false } }),
    prisma.card.count(),
    prisma.card.count({ where: { origin: CardOrigin.AI } }),
    prisma.card.count({ where: { origin: CardOrigin.TEMPLATE } }),
    prisma.download.count(),
    prisma.guestSession.count(),
    prisma.guestSession.count({ where: { revokedAt: null, expiresAt: { gt: now } } }),
    prisma.user.count(),
    prisma.aIGeneration.count({ where: { status: GenerationStatus.COMPLETED } }),
    prisma.aIGeneration.count({ where: { status: GenerationStatus.FAILED } }),
  ]);
  return { categories, activeTemplates, inactiveTemplates, cards, aiCards, templateCards, downloads, guestSessions, activeGuestSessions, users, aiCompleted, aiFailed };
}

export type DailyPoint = { day: string; template: number; ai: number; downloads: number };

/** Séries quotidiennes (UTC) sur les N derniers jours, jours vides inclus. */
export async function getDailySeries(days = 30): Promise<DailyPoint[]> {
  const start = new Date();
  start.setUTCHours(0, 0, 0, 0);
  start.setUTCDate(start.getUTCDate() - (days - 1));

  const [cardRows, downloadRows] = await Promise.all([
    prisma.$queryRaw<{ day: Date; origin: CardOrigin; count: number }[]>`
      SELECT date_trunc('day', "createdAt") AS day, origin, count(*)::int AS count
      FROM cards WHERE "createdAt" >= ${start} GROUP BY 1, 2`,
    prisma.$queryRaw<{ day: Date; count: number }[]>`
      SELECT date_trunc('day', "downloadedAt") AS day, count(*)::int AS count
      FROM downloads WHERE "downloadedAt" >= ${start} GROUP BY 1`,
  ]);

  const points = new Map<string, DailyPoint>();
  for (let i = 0; i < days; i++) {
    const d = new Date(start);
    d.setUTCDate(start.getUTCDate() + i);
    const key = d.toISOString().slice(0, 10);
    points.set(key, { day: key, template: 0, ai: 0, downloads: 0 });
  }
  for (const r of cardRows) {
    const p = points.get(new Date(r.day).toISOString().slice(0, 10));
    if (p) p[r.origin === CardOrigin.AI ? "ai" : "template"] += r.count;
  }
  for (const r of downloadRows) {
    const p = points.get(new Date(r.day).toISOString().slice(0, 10));
    if (p) p.downloads += r.count;
  }
  return [...points.values()];
}

/** Répartition des cartes par catégorie (les cartes IA n'ont pas de modèle : groupe dédié). */
export async function getCardsByCategory() {
  const rows = await prisma.$queryRaw<{ name: string | null; origin: CardOrigin; count: number }[]>`
    SELECT cat.name AS name, c.origin AS origin, count(*)::int AS count
    FROM cards c
    LEFT JOIN templates t ON t.id = c."templateId"
    LEFT JOIN categories cat ON cat.id = t."categoryId"
    GROUP BY 1, 2
    ORDER BY 3 DESC`;
  return rows.map((r) => ({
    label: r.name ?? (r.origin === CardOrigin.AI ? "Création IA (sans modèle)" : "Modèle supprimé"),
    count: r.count,
  }));
}

export type ActivityItem = { at: Date; kind: "card" | "download" | "payment" | "ai"; label: string; href: string };

export async function getRecentActivity(limit = 12): Promise<ActivityItem[]> {
  const [cards, downloads, payments, generations] = await Promise.all([
    prisma.card.findMany({ orderBy: { createdAt: "desc" }, take: limit, select: { id: true, title: true, origin: true, createdAt: true } }),
    prisma.download.findMany({ orderBy: { downloadedAt: "desc" }, take: limit, select: { id: true, format: true, downloadedAt: true, cardId: true } }),
    prisma.payment.findMany({ orderBy: { createdAt: "desc" }, take: limit, select: { id: true, txRef: true, status: true, createdAt: true } }),
    prisma.aIGeneration.findMany({ orderBy: { createdAt: "desc" }, take: limit, select: { id: true, kind: true, status: true, createdAt: true } }),
  ]);
  const items: ActivityItem[] = [
    ...cards.map((c) => ({ at: c.createdAt, kind: "card" as const, label: `Carte ${c.origin === CardOrigin.AI ? "IA" : "modèle"} créée${c.title ? ` : ${c.title}` : ""}`, href: `/gestion_foryou/cards/${c.id}` })),
    ...downloads.map((d) => ({ at: d.downloadedAt, kind: "download" as const, label: `Téléchargement ${d.format}`, href: "/gestion_foryou/downloads" })),
    ...payments.map((p) => ({ at: p.createdAt, kind: "payment" as const, label: `Paiement ${p.txRef} — ${p.status}`, href: `/gestion_foryou/payments/${p.id}` })),
    ...generations.map((g) => ({ at: g.createdAt, kind: "ai" as const, label: `Génération ${g.kind === "CARD_CONCEPT" ? "texte" : "image"} — ${g.status}`, href: `/gestion_foryou/ai-generations/${g.id}` })),
  ];
  return items.sort((a, b) => b.at.getTime() - a.at.getTime()).slice(0, limit);
}

export async function getLatest() {
  const [cards, downloads] = await Promise.all([
    prisma.card.findMany({
      orderBy: { createdAt: "desc" }, take: 5,
      select: { id: true, title: true, origin: true, status: true, createdAt: true, template: { select: { title: true } } },
    }),
    prisma.download.findMany({
      orderBy: { downloadedAt: "desc" }, take: 5,
      select: { id: true, format: true, downloadedAt: true, card: { select: { id: true, title: true } } },
    }),
  ]);
  return { cards, downloads };
}

/** Indicateurs de la barre supérieure. */
export async function getAdminIndicators() {
  const since = new Date(Date.now() - 24 * 3_600_000);
  const [failedAi, pendingPayments] = await prisma.$transaction([
    prisma.aIGeneration.count({ where: { status: GenerationStatus.FAILED, createdAt: { gte: since } } }),
    prisma.payment.count({ where: { status: PaymentStatus.PENDING } }),
  ]);
  return { failedAi, pendingPayments };
}
