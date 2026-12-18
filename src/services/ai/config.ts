import { AIServiceError } from "./errors";

/** Configuration IA lue côté serveur uniquement. Les secrets ne quittent jamais ce module. */

function readInt(name: string, fallback: number, min: number, max: number): number {
  const raw = process.env[name]?.trim();
  if (!raw) return fallback;
  const value = Number.parseInt(raw, 10);
  return Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
}

export function getGeminiConfig() {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) throw new AIServiceError("CONFIG_MISSING");
  return {
    apiKey,
    // Modèle stable vérifié sur le compte (gratuit) ; surchargeable par variable d'environnement.
    model: process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash",
    timeoutMs: readInt("GEMINI_TIMEOUT_MS", 180_000, 10_000, 300_000),
  };
}

export function getCloudflareConfig() {
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID?.trim();
  const apiToken = process.env.CLOUDFLARE_API_TOKEN?.trim();
  if (!accountId || !apiToken) throw new AIServiceError("CONFIG_MISSING");
  if (!/^[a-f0-9]{32}$/i.test(accountId)) throw new AIServiceError("CONFIG_MISSING");
  return {
    accountId,
    apiToken,
    model: process.env.CLOUDFLARE_IMAGE_MODEL?.trim() || "@cf/black-forest-labs/flux-1-schnell",
    // flux-1-schnell : 4 étapes par défaut, 8 maximum (schéma vérifié via l'API Cloudflare).
    steps: readInt("CLOUDFLARE_IMAGE_STEPS", 4, 1, 8),
    timeoutMs: readInt("CLOUDFLARE_TIMEOUT_MS", 60_000, 5_000, 180_000),
  };
}

/**
 * Limites gratuites : par session anonyme et globales (protection du quota gratuit).
 * Quota gratuit Gemini constaté sur le compte : 20 requêtes / jour / modèle (GenerateRequestsPerDayPerProjectPerModel-FreeTier).
 * La limite globale par défaut (18) garde une marge ; l'analyse des références consomme le même quota.
 */
export function getAILimits() {
  return {
    sessionConceptsPerDay: readInt("AI_SESSION_CONCEPTS_PER_DAY", 3, 0, 1000),
    sessionImagesPerDay: readInt("AI_SESSION_IMAGES_PER_DAY", 6, 0, 1000),
    globalConceptsPerDay: readInt("AI_GLOBAL_CONCEPTS_PER_DAY", 18, 0, 100_000),
    // Coût réel en « neurones » Cloudflare par image non vérifié : à ajuster d'après le tableau de bord.
    globalImagesPerDay: readInt("AI_GLOBAL_IMAGES_PER_DAY", 50, 0, 100_000),
    inProgressWindowMs: 3 * 60 * 1000,
  };
}

/** Niveau de réflexion de Gemini pour la rédaction + direction artistique (compromis qualité / délai). */
export function getConceptThinkingLevel(): "MINIMAL" | "LOW" | "MEDIUM" | "HIGH" {
  const value = process.env.GEMINI_CONCEPT_THINKING?.trim().toUpperCase();
  return value === "MINIMAL" || value === "MEDIUM" || value === "HIGH" ? value : "LOW";
}
