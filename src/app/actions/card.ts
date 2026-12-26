"use server";

import { getOrCreateGuestSession } from "@/lib/guest-session";
import { createDraftCard, updateDraftCard, type DraftCardInput } from "@/services/card.service";
import { RecipientType } from "@/generated/prisma/enums";

export type SaveDraftResult = { ok: true; cardId: string } | { ok: false; error: string };

function parseInput(data: FormData): DraftCardInput | string {
  const recipientName = String(data.get("recipientName") ?? "");
  const recipientType = String(data.get("recipientType") ?? "AUTRE");
  const customMessage = String(data.get("customMessage") ?? "");
  const backgroundColor = String(data.get("backgroundColor") ?? "#fff7ed");
  const textColor = String(data.get("textColor") ?? "#292524");
  const vertical = String(data.get("vertical") ?? "center") as DraftCardInput["vertical"]; // ajouté
  const horizontal = String(data.get("horizontal") ?? "center") as DraftCardInput["horizontal"]; // ajouté
  if (!Object.values(RecipientType).includes(recipientType as RecipientType)) return "Type de destinataire invalide.";
  if (recipientName.trim().length < 1 || recipientName.length > 100) return "Le nom doit contenir entre 1 et 100 caractères.";
  if (customMessage.trim().length < 1 || customMessage.length > 500) return "Le message doit contenir entre 1 et 500 caractères.";
  if (!/^#[\da-f]{6}$/i.test(backgroundColor) || !/^#[\da-f]{6}$/i.test(textColor)) return "Couleur invalide.";
  return { recipientName, recipientType: recipientType as RecipientType, customMessage, backgroundColor, textColor, vertical, horizontal }; // modifié
}

export async function saveCardDraft(data: FormData, templateId: string, cardId?: string): Promise<SaveDraftResult> {
  const input = parseInput(data);
  if (typeof input === "string") return { ok: false, error: input };
  try {
    const session = await getOrCreateGuestSession();
    const card = cardId
      ? await updateDraftCard(input, session.id, cardId)
      : await createDraftCard(input, session.id, templateId);
    return { ok: true, cardId: card.id };
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    const safeErrors = [
      "Le nom doit contenir entre 1 et 100 caractères.",
      "Le message doit contenir entre 1 et 500 caractères.",
      "Le type de destinataire est invalide.",
      "Les couleurs sélectionnées sont invalides.",
      "Ce modèle n’est plus disponible.",
      "Le modèle ne possède pas de design exploitable.",
      "Ce brouillon est introuvable ou ne peut plus être modifié.",
    ];
    return {
      ok: false,
      error: safeErrors.includes(message) ? message : "La sauvegarde a échoué. Réessayez dans un instant.",
    };
  }
}