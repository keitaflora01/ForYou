import "server-only";

import { AIGenerationKind, GenerationStatus } from "@/generated/prisma/enums";
import { prisma } from "@/lib/prisma";
import { getAILimits } from "./config";
import { AIServiceError } from "./errors";

/**
 * Quotas gratuits : chaque tentative compte (même échouée), car elle consomme le quota du fournisseur.
 * - limite par session anonyme sur 24 h glissantes ;
 * - limite globale sur 24 h (protège le quota gratuit contre la multiplication de sessions) ;
 * - une seule génération du même type à la fois par carte.
 */
export async function assertGenerationAllowed(kind: AIGenerationKind, guestSessionId: string, cardId: string) {
  const limits = getAILimits();
  const now = Date.now();
  const since = new Date(now - 24 * 60 * 60 * 1000);

  const running = await prisma.aIGeneration.findFirst({
    where: { cardId, kind, status: GenerationStatus.PROCESSING, startedAt: { gte: new Date(now - limits.inProgressWindowMs) } },
    select: { id: true },
  });
  if (running) throw new AIServiceError("IN_PROGRESS");

  const isConcept = kind === AIGenerationKind.CARD_CONCEPT;
  const sessionLimit = isConcept ? limits.sessionConceptsPerDay : limits.sessionImagesPerDay;
  const globalLimit = isConcept ? limits.globalConceptsPerDay : limits.globalImagesPerDay;

  const [sessionCount, globalCount] = await Promise.all([
    prisma.aIGeneration.count({ where: { kind, createdAt: { gte: since }, card: { guestSessionId } } }),
    prisma.aIGeneration.count({ where: { kind, createdAt: { gte: since } } }),
  ]);
  if (globalCount >= globalLimit) throw new AIServiceError("GLOBAL_LIMIT");
  if (sessionCount >= sessionLimit) throw new AIServiceError("SESSION_LIMIT");

  return { sessionRemaining: sessionLimit - sessionCount - 1 };
}

export async function getRemainingQuota(guestSessionId: string) {
  const limits = getAILimits();
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const [concepts, images] = await Promise.all([
    prisma.aIGeneration.count({ where: { kind: AIGenerationKind.CARD_CONCEPT, createdAt: { gte: since }, card: { guestSessionId } } }),
    prisma.aIGeneration.count({ where: { kind: AIGenerationKind.BACKGROUND_IMAGE, createdAt: { gte: since }, card: { guestSessionId } } }),
  ]);
  return {
    concepts: Math.max(0, limits.sessionConceptsPerDay - concepts),
    images: Math.max(0, limits.sessionImagesPerDay - images),
  };
}
