import "server-only";

import { CardOrigin, CardStatus, RecipientType } from "@/generated/prisma/enums";
import { prisma } from "@/lib/prisma";

export type DraftCardInput = {
  recipientName: string;
  recipientType: RecipientType;
  customMessage: string;
  backgroundColor: string;
  textColor: string;
  vertical: "top" | "center" | "bottom";
  horizontal: "left" | "center" | "right";
};

const cardSelect = {
  id: true,
  title: true,
  recipientName: true,
  recipientType: true,
  customMessage: true,
  customization: true,
  status: true,
  templateId: true,
};

export async function getActiveTemplateById(templateId: string) {
  return prisma.template.findFirst({
    where: { id: templateId, isActive: true, category: { isActive: true } },
    select: {
      id: true, title: true, description: true, previewImageKey: true,
      targetAudience: true, baseDesign: true,
      category: { select: { name: true, slug: true } },
    },
  });
}

export async function getCardById(cardId: string, guestSessionId: string) {
  return prisma.card.findFirst({
    where: { id: cardId, guestSessionId },
    select: cardSelect,
  });
}

function validateDraft(input: DraftCardInput): string | null {
  if (input.recipientName.trim().length < 1 || input.recipientName.trim().length > 100) return "Le nom doit contenir entre 1 et 100 caractères.";
  if (input.customMessage.trim().length < 1 || input.customMessage.length > 500) return "Le message doit contenir entre 1 et 500 caractères.";
  if (!Object.values(RecipientType).includes(input.recipientType)) return "Le type de destinataire est invalide.";
  if (!/^#[\da-f]{6}$/i.test(input.backgroundColor) || !/^#[\da-f]{6}$/i.test(input.textColor)) return "Les couleurs sélectionnées sont invalides.";
  return null;
}

function buildCustomization(input: DraftCardInput) {
  return {
    backgroundColor: input.backgroundColor,
    textColor: input.textColor,
    vertical: input.vertical,
    horizontal: input.horizontal,
  };
}

export async function createDraftCard(input: DraftCardInput, guestSessionId: string, templateId: string) {
  const error = validateDraft(input);
  if (error) throw new Error(error);
  const template = await getActiveTemplateById(templateId);
  if (!template) throw new Error("Ce modèle n’est plus disponible.");
  if (template.baseDesign === null) throw new Error("Le modèle ne possède pas de design exploitable.");

  return prisma.card.create({
    data: {
      origin: CardOrigin.TEMPLATE,
      status: CardStatus.DRAFT,
      recipientName: input.recipientName.trim(),
      recipientType: input.recipientType,
      customMessage: input.customMessage.trim(),
      customization: buildCustomization(input),
      designSnapshot: template.baseDesign,
      previewImageKey: template.previewImageKey,
      title: template.title,
      guestSessionId,
      templateId,
    },
    select: cardSelect,
  });
}

export async function updateDraftCard(input: DraftCardInput, guestSessionId: string, cardId: string) {
  const error = validateDraft(input);
  if (error) throw new Error(error);
  const existing = await prisma.card.findFirst({
    where: { id: cardId, guestSessionId, status: CardStatus.DRAFT, unlockedAt: null },
    select: { id: true },
  });
  if (!existing) throw new Error("Ce brouillon est introuvable ou ne peut plus être modifié.");

  return prisma.card.update({
    where: { id: existing.id },
    data: {
      recipientName: input.recipientName.trim(),
      recipientType: input.recipientType,
      customMessage: input.customMessage.trim(),
      customization: buildCustomization(input),
    },
    select: cardSelect,
  });
}