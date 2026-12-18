"use server";

import { getOrCreateGuestSession } from "@/lib/guest-session";
import { ImageValidationError, validateUploadedPhoto } from "@/lib/image-validation";
import {
  createAICardDraft,
  generateBackgroundForCard,
  generateConceptForCard,
  saveAICardEdits,
  type CreateAICardInput,
} from "@/services/ai/ai-card-orchestrator.service";
import { AIServiceError, logAIError, toUserMessage } from "@/services/ai/errors";

type ActionResult<T = object> = ({ ok: true } & T) | { ok: false; error: string };

const CUID = /^c[a-z0-9]{20,32}$/;

function fail(context: string, error: unknown): { ok: false; error: string } {
  if (error instanceof ImageValidationError) return { ok: false, error: error.message };
  if (!(error instanceof AIServiceError) || !["INVALID_INPUT", "NOT_FOUND", "IN_PROGRESS", "SESSION_LIMIT"].includes(error.code)) {
    logAIError(context, error);
  }
  return { ok: false, error: toUserMessage(error, "Une erreur inattendue est survenue. Réessayez dans un instant.") };
}

/**
 * Crée une carte IA : brouillon + photo originale (rapide, aucun appel IA).
 * L'éditeur lance ensuite la rédaction et la direction artistique, puis le décor, en affichant leur état.
 */
export async function createAICardAction(formData: FormData): Promise<ActionResult<{ cardId: string }>> {
  try {
    const session = await getOrCreateGuestSession();
    const photoMode = String(formData.get("photoMode") ?? "none");
    const photo = photoMode === "none" ? null : await validateUploadedPhoto(formData.get("photo"));
    const input = {
      description: String(formData.get("description") ?? ""),
      recipientName: String(formData.get("recipientName") ?? ""),
      recipientType: String(formData.get("recipientType") ?? "AUTRE"),
      language: String(formData.get("language") ?? "fr"),
      photoMode,
      stylePreference: String(formData.get("stylePreference") ?? "") || undefined,
    } as CreateAICardInput;
    const { cardId } = await createAICardDraft(input, photo, session.id);
    return { ok: true, cardId };
  } catch (error) {
    return fail("create-card", error);
  }
}

export async function generateConceptAction(cardId: string, regenerate: boolean): Promise<ActionResult> {
  if (!CUID.test(cardId)) return { ok: false, error: toUserMessage(new AIServiceError("NOT_FOUND")) };
  try {
    const session = await getOrCreateGuestSession();
    await generateConceptForCard(cardId, session.id, { regenerate: regenerate === true });
    return { ok: true };
  } catch (error) {
    return fail("concept", error);
  }
}

export async function generateBackgroundAction(cardId: string, force: boolean): Promise<ActionResult<{ assetId: string }>> {
  if (!CUID.test(cardId)) return { ok: false, error: toUserMessage(new AIServiceError("NOT_FOUND")) };
  try {
    const session = await getOrCreateGuestSession();
    const { assetId } = await generateBackgroundForCard(cardId, session.id, { force: force === true });
    return { ok: true, assetId };
  } catch (error) {
    return fail("background", error);
  }
}

export async function saveAICardAction(
  cardId: string,
  payload: { recipientName: string; recipientType: string; customization: unknown },
): Promise<ActionResult> {
  if (!CUID.test(cardId) || !payload || typeof payload !== "object") return { ok: false, error: toUserMessage(new AIServiceError("INVALID_INPUT")) };
  try {
    const session = await getOrCreateGuestSession();
    await saveAICardEdits(cardId, session.id, {
      recipientName: String(payload.recipientName ?? ""),
      recipientType: String(payload.recipientType ?? ""),
      customization: payload.customization,
    });
    return { ok: true };
  } catch (error) {
    return fail("save", error);
  }
}
