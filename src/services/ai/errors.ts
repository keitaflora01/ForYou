/**
 * Erreurs contrôlées du système IA.
 * Le message utilisateur ne contient jamais de détail brut des fournisseurs.
 */
export type AIErrorCode =
  | "CONFIG_MISSING"
  | "PROVIDER_QUOTA"
  | "SESSION_LIMIT"
  | "GLOBAL_LIMIT"
  | "PROVIDER_ERROR"
  | "INVALID_OUTPUT"
  | "INVALID_INPUT"
  | "NOT_FOUND"
  | "IN_PROGRESS";

const userMessages: Record<AIErrorCode, string> = {
  CONFIG_MISSING: "La génération IA n’est pas disponible pour le moment (configuration incomplète).",
  PROVIDER_QUOTA: "Le quota gratuit du service IA est épuisé pour aujourd’hui. Réessayez plus tard ou modifiez votre carte manuellement.",
  SESSION_LIMIT: "Vous avez atteint la limite de générations IA pour aujourd’hui. Vous pouvez continuer à modifier votre carte manuellement.",
  GLOBAL_LIMIT: "Le service IA a atteint sa limite quotidienne gratuite. Réessayez demain ou modifiez votre carte manuellement.",
  PROVIDER_ERROR: "Le service IA n’a pas pu répondre. Réessayez dans un instant.",
  INVALID_OUTPUT: "L’IA a produit une réponse inexploitable. Réessayez dans un instant.",
  INVALID_INPUT: "Les informations envoyées sont invalides.",
  NOT_FOUND: "Cette carte est introuvable ou ne peut plus être modifiée.",
  IN_PROGRESS: "Une génération est déjà en cours pour cette carte. Patientez quelques secondes.",
};

export class AIServiceError extends Error {
  readonly code: AIErrorCode;
  readonly userMessage: string;

  constructor(code: AIErrorCode, userMessage?: string, options?: { cause?: unknown }) {
    super(`[${code}] ${userMessage ?? userMessages[code]}`, options);
    this.name = "AIServiceError";
    this.code = code;
    this.userMessage = userMessage ?? userMessages[code];
  }
}

export function toUserMessage(error: unknown, fallback = userMessages.PROVIDER_ERROR): string {
  return error instanceof AIServiceError ? error.userMessage : fallback;
}

/** Journalisation sans secret ni contenu utilisateur. */
export function logAIError(context: string, error: unknown) {
  const code = error instanceof AIServiceError ? error.code : "UNEXPECTED";
  const cause = error instanceof AIServiceError ? error.cause : error;
  const status = typeof cause === "object" && cause && "status" in cause ? String((cause as { status: unknown }).status) : "";
  const name = cause instanceof Error ? cause.name : typeof cause;
  console.error(`[ai] ${context} failed: code=${code}${status ? ` status=${status}` : ""} cause=${name}`);
}
