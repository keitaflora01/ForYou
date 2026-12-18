import "server-only";

import { createHash, randomUUID } from "node:crypto";
import { z } from "zod";
import { AIGenerationKind, CardAssetKind, CardOrigin, CardStatus, GenerationStatus, RecipientType } from "@/generated/prisma/enums";
import { extensionFor, validateImageBytes, type ValidatedImage } from "@/lib/image-validation";
import { prisma } from "@/lib/prisma";
import { getStorage, type FileStorage } from "@/lib/storage";
import { buildImagePrompt, generateCardConcept } from "./art-direction.service";
import { createCloudflareImageGenerator, type ImageGenerator } from "./cloudflare-image.service";
import { AIServiceError } from "./errors";
import { createGeminiGenerator, type StructuredGenerator } from "./gemini.service";
import { composeCard } from "./image-composition.service";
import { assertGenerationAllowed } from "./quota.service";
import { getAnalyzedReferences, selectReferencesForBrief } from "./reference-image.service";
import {
  aiCustomizationSchema,
  cardConceptSchema,
  languageSchema,
  PHOTO_MODES,
  type AICustomization,
  type CardConcept,
} from "./schemas";

/**
 * Orchestrateur : point d'entrée unique des générations IA d'une carte.
 * Toute opération vérifie que la carte appartient à la session anonyme (identifiant issu du cookie serveur).
 */

export type AIDeps = { text: StructuredGenerator; image: ImageGenerator; storage: FileStorage };

function resolveDeps(deps?: Partial<AIDeps>) {
  return {
    text: () => deps?.text ?? createGeminiGenerator(),
    image: () => deps?.image ?? createCloudflareImageGenerator(),
    storage: () => deps?.storage ?? getStorage(),
  };
}

export const RECIPIENT_LABELS: Record<RecipientType, string> = {
  PAPA: "son père", MAMAN: "sa mère", AMOUREUX: "son amoureux", AMOUREUSE: "son amoureuse",
  FRERE: "son frère", SOEUR: "sa sœur", AMI: "un ami", AMIE: "une amie", ENFANT: "son enfant",
  COLLEGUE: "un·e collègue", AUTRE: "une personne proche",
};

export const createAICardInputSchema = z.object({
  description: z.string().trim().min(10, "Décrivez votre carte en quelques phrases (10 caractères minimum).").max(1500, "La description est limitée à 1500 caractères."),
  recipientName: z.string().trim().min(1, "Indiquez le nom du destinataire.").max(100, "Le nom est limité à 100 caractères."),
  recipientType: z.enum(Object.values(RecipientType) as [RecipientType, ...RecipientType[]]),
  language: languageSchema,
  photoMode: z.enum(PHOTO_MODES),
  stylePreference: z.string().trim().max(80).optional(),
});
export type CreateAICardInput = z.infer<typeof createAICardInputSchema>;

function sha256(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

async function getOwnedAIDraft(cardId: string, guestSessionId: string) {
  const card = await prisma.card.findFirst({
    where: { id: cardId, guestSessionId, origin: CardOrigin.AI, status: CardStatus.DRAFT, unlockedAt: null },
    select: { id: true, recipientName: true, recipientType: true, customization: true },
  });
  if (!card) throw new AIServiceError("NOT_FOUND");
  const parsed = aiCustomizationSchema.safeParse(card.customization);
  if (!parsed.success) throw new AIServiceError("NOT_FOUND");
  return { ...card, customization: parsed.data };
}

async function getLatestConcept(cardId: string): Promise<CardConcept | null> {
  const gen = await prisma.aIGeneration.findFirst({
    where: { cardId, kind: AIGenerationKind.CARD_CONCEPT, status: GenerationStatus.COMPLETED },
    orderBy: { createdAt: "desc" },
    select: { output: true },
  });
  const parsed = cardConceptSchema.safeParse(gen?.output);
  return parsed.success ? parsed.data : null;
}

/** Étape 1 : crée le brouillon et conserve la photo originale (aucun appel IA). */
export async function createAICardDraft(
  rawInput: CreateAICardInput,
  photo: ValidatedImage | null,
  guestSessionId: string,
  deps?: Partial<AIDeps>,
) {
  const parsed = createAICardInputSchema.safeParse(rawInput);
  if (!parsed.success) throw new AIServiceError("INVALID_INPUT", parsed.error.issues[0]?.message);
  const input = parsed.data;
  if (input.photoMode !== "none" && !photo) {
    throw new AIServiceError("INVALID_INPUT", "Ajoutez une photo ou choisissez l’option « Sans photo ».");
  }

  const customization: AICustomization = {
    kind: "ai-v1",
    backgroundColor: "#f7f3ec",
    textColor: "#2b2522",
    brief: { description: input.description, language: input.language, photoMode: input.photoMode, stylePreference: input.stylePreference || undefined },
    text: { title: "", mainMessage: "", closingMessage: "" },
    selectedVariant: 0,
    font: "serif",
    textZone: "bottom",
    overlayOpacity: 0,
    backgroundAssetId: null,
    photo: null,
  };

  const card = await prisma.card.create({
    data: {
      origin: CardOrigin.AI,
      status: CardStatus.DRAFT,
      recipientName: input.recipientName,
      recipientType: input.recipientType,
      customMessage: "",
      customization,
      guestSessionId,
    },
    select: { id: true },
  });

  if (photo && input.photoMode !== "none") {
    const storage = resolveDeps(deps).storage();
    const storageKey = `cards/${card.id}/photo-${randomUUID()}.${extensionFor(photo.mimeType)}`;
    // Octets d'origine stockés tels quels : la photo n'est jamais régénérée ni retouchée.
    await storage.put(storageKey, photo.bytes, photo.mimeType);
    const asset = await prisma.cardAsset.create({
      data: {
        kind: CardAssetKind.PERSONAL_PHOTO, storageKey, mimeType: photo.mimeType,
        width: photo.width, height: photo.height, sizeBytes: photo.sizeBytes, sha256: photo.sha256, cardId: card.id,
      },
      select: { id: true },
    });
    customization.photo = { assetId: asset.id, x: 0.5, y: 0.34, width: 0.56, shape: "rounded", rotation: 0, focusX: 0.5, focusY: 0.5, visible: true };
    await prisma.card.update({ where: { id: card.id }, data: { customization } });
  }

  return { cardId: card.id };
}

/** Étape 2 : compréhension + textes + analyse photo + direction artistique (Gemini). */
export async function generateConceptForCard(
  cardId: string,
  guestSessionId: string,
  options: { regenerate: boolean },
  deps?: Partial<AIDeps>,
) {
  const card = await getOwnedAIDraft(cardId, guestSessionId);
  const resolved = resolveDeps(deps);
  const brief = card.customization.brief;

  const photoAsset = card.customization.photo
    ? await prisma.cardAsset.findFirst({ where: { id: card.customization.photo.assetId, cardId, kind: CardAssetKind.PERSONAL_PHOTO } })
    : null;

  const previous = options.regenerate
    ? await prisma.aIGeneration.findMany({
      where: { cardId, kind: AIGenerationKind.CARD_CONCEPT, status: GenerationStatus.COMPLETED },
      orderBy: { createdAt: "desc" }, take: 2, select: { output: true },
    })
    : [];
  const previousTitles = previous.flatMap((g) => {
    const p = cardConceptSchema.safeParse(g.output);
    return p.success ? p.data.variants.map((v) => v.title) : [];
  });

  const text = resolved.text();
  const requestHash = sha256(JSON.stringify({
    v: 1, model: text.model, brief, recipient: [card.recipientName, card.recipientType], photo: photoAsset?.sha256 ?? null, previousTitles,
  }));

  if (!options.regenerate) {
    const cached = await prisma.aIGeneration.findFirst({
      where: { cardId, kind: AIGenerationKind.CARD_CONCEPT, status: GenerationStatus.COMPLETED, requestHash },
      orderBy: { createdAt: "desc" }, select: { output: true },
    });
    const parsed = cardConceptSchema.safeParse(cached?.output);
    if (parsed.success) return { concept: parsed.data, reused: true };
  }

  await assertGenerationAllowed(AIGenerationKind.CARD_CONCEPT, guestSessionId, cardId);

  const photoBytes = photoAsset ? await resolved.storage().get(photoAsset.storageKey) : null;
  if (photoAsset && !photoBytes) throw new AIServiceError("NOT_FOUND", "La photo de cette carte est introuvable.");

  const generation = await prisma.aIGeneration.create({
    data: {
      kind: AIGenerationKind.CARD_CONCEPT, prompt: brief.description, provider: text.provider, model: text.model,
      status: GenerationStatus.PROCESSING, startedAt: new Date(), requestHash, cardId,
    },
    select: { id: true },
  });

  let concept: CardConcept;
  try {
    const references = selectReferencesForBrief(await getAnalyzedReferences(), brief.description, 12);
    concept = await generateCardConcept(
      { ...brief, recipientName: card.recipientName, recipientLabel: RECIPIENT_LABELS[card.recipientType], previousTitles },
      references,
      photoAsset && photoBytes ? { bytes: photoBytes, mimeType: photoAsset.mimeType } : null,
      text,
    );
  } catch (error) {
    const code = error instanceof AIServiceError ? error.code : "UNEXPECTED";
    await prisma.aIGeneration.update({
      where: { id: generation.id },
      data: { status: GenerationStatus.FAILED, errorMessage: code, completedAt: new Date() },
    });
    throw error;
  }

  await prisma.aIGeneration.update({
    where: { id: generation.id },
    data: { status: GenerationStatus.COMPLETED, output: concept, completedAt: new Date() },
  });
  if (photoAsset && concept.photoAnalysis) {
    await prisma.cardAsset.update({ where: { id: photoAsset.id }, data: { analysis: concept.photoAnalysis } });
  }

  // Première génération : on applique la proposition et la mise en page.
  // Régénération : on ne touche pas aux textes déjà modifiés ; l'utilisateur choisit une variante.
  const latest = await getOwnedAIDraft(cardId, guestSessionId);
  const isFirst = !latest.customization.text.mainMessage;
  const art = concept.artDirection;
  const custom: AICustomization = { ...latest.customization };
  if (isFirst) {
    const v = concept.variants[0];
    custom.text = { title: v.title, mainMessage: v.mainMessage, closingMessage: v.closingMessage };
    custom.selectedVariant = 0;
    custom.font = art.suggestedFont;
    custom.textColor = art.suggestedTextColor;
    custom.backgroundColor = art.suggestedOverlayColor;
    custom.overlayOpacity = 0.12;
    custom.textZone = art.textZone;
    if (custom.photo && art.photoPlacement) {
      custom.photo = {
        ...custom.photo,
        ...art.photoPlacement,
        focusX: concept.photoAnalysis?.focusX ?? 0.5,
        focusY: concept.photoAnalysis?.focusY ?? 0.5,
      };
    }
  }
  await prisma.card.update({
    where: { id: cardId },
    data: {
      customization: custom,
      ...(isFirst ? { title: custom.text.title, customMessage: custom.text.mainMessage } : {}),
    },
  });
  return { concept, reused: false };
}

/** Étape 3 : décor généré par Cloudflare à partir de la direction artistique. */
export async function generateBackgroundForCard(
  cardId: string,
  guestSessionId: string,
  options: { force: boolean },
  deps?: Partial<AIDeps>,
) {
  const card = await getOwnedAIDraft(cardId, guestSessionId);
  const concept = await getLatestConcept(cardId);
  if (!concept) throw new AIServiceError("INVALID_INPUT", "Générez d’abord les textes et la direction artistique.");
  const resolved = resolveDeps(deps);
  const image = resolved.image();

  const prompt = buildImagePrompt(concept.artDirection, Boolean(card.customization.photo));
  const requestHash = sha256(JSON.stringify({ v: 1, model: image.model, prompt }));

  if (!options.force) {
    const cached = await prisma.aIGeneration.findFirst({
      where: { cardId, kind: AIGenerationKind.BACKGROUND_IMAGE, status: GenerationStatus.COMPLETED, requestHash },
      orderBy: { createdAt: "desc" }, select: { resultImageKey: true },
    });
    const asset = cached?.resultImageKey
      ? await prisma.cardAsset.findFirst({ where: { cardId, storageKey: cached.resultImageKey }, select: { id: true } })
      : null;
    if (asset) {
      await setBackgroundAsset(cardId, guestSessionId, asset.id);
      return { assetId: asset.id, reused: true };
    }
  }

  await assertGenerationAllowed(AIGenerationKind.BACKGROUND_IMAGE, guestSessionId, cardId);

  const generation = await prisma.aIGeneration.create({
    data: {
      kind: AIGenerationKind.BACKGROUND_IMAGE, prompt, provider: image.provider, model: image.model,
      status: GenerationStatus.PROCESSING, startedAt: new Date(), requestHash, cardId,
    },
    select: { id: true },
  });

  try {
    const result = await image.generate(prompt);
    const validated = await validateImageBytes(result.bytes, 15 * 1024 * 1024).catch((cause) => {
      throw new AIServiceError("INVALID_OUTPUT", undefined, { cause });
    });
    const storageKey = `cards/${cardId}/background-${generation.id}.${extensionFor(validated.mimeType)}`;
    await resolved.storage().put(storageKey, validated.bytes, validated.mimeType);
    const asset = await prisma.cardAsset.create({
      data: {
        kind: CardAssetKind.AI_BACKGROUND, storageKey, mimeType: validated.mimeType, width: validated.width,
        height: validated.height, sizeBytes: validated.sizeBytes, sha256: validated.sha256, cardId,
      },
      select: { id: true },
    });
    await prisma.aIGeneration.update({
      where: { id: generation.id },
      data: { status: GenerationStatus.COMPLETED, resultImageKey: storageKey, completedAt: new Date() },
    });
    await setBackgroundAsset(cardId, guestSessionId, asset.id);
    return { assetId: asset.id, reused: false };
  } catch (error) {
    const code = error instanceof AIServiceError ? error.code : "UNEXPECTED";
    await prisma.aIGeneration.update({
      where: { id: generation.id },
      data: { status: GenerationStatus.FAILED, errorMessage: code, completedAt: new Date() },
    });
    throw error;
  }
}

async function setBackgroundAsset(cardId: string, guestSessionId: string, assetId: string) {
  // Relecture juste avant l'écriture pour ne pas écraser des modifications récentes de l'éditeur.
  const fresh = await getOwnedAIDraft(cardId, guestSessionId);
  if (fresh.customization.backgroundAssetId === assetId) return;
  await prisma.card.update({ where: { id: cardId }, data: { customization: { ...fresh.customization, backgroundAssetId: assetId } } });
}

/** Enregistre les modifications de l'éditeur (texte, photo, couleurs, cadrage). */
export async function saveAICardEdits(
  cardId: string,
  guestSessionId: string,
  input: { recipientName: string; recipientType: string; customization: unknown },
) {
  const card = await getOwnedAIDraft(cardId, guestSessionId);
  const recipientName = input.recipientName.trim();
  if (recipientName.length < 1 || recipientName.length > 100) throw new AIServiceError("INVALID_INPUT", "Le nom doit contenir entre 1 et 100 caractères.");
  if (!Object.values(RecipientType).includes(input.recipientType as RecipientType)) throw new AIServiceError("INVALID_INPUT", "Type de destinataire invalide.");

  const parsed = aiCustomizationSchema.safeParse(input.customization);
  if (!parsed.success) throw new AIServiceError("INVALID_INPUT", "Les réglages de la carte sont invalides.");
  // Le brief et les fichiers ne peuvent pas être réattribués depuis le navigateur.
  const next: AICustomization = { ...parsed.data, brief: card.customization.brief };
  if (!next.text.mainMessage.trim()) throw new AIServiceError("INVALID_INPUT", "Le message principal ne peut pas être vide.");

  const assetIds = [next.backgroundAssetId, next.photo?.assetId].filter((id): id is string => Boolean(id));
  if (assetIds.length) {
    const owned = await prisma.cardAsset.findMany({ where: { id: { in: assetIds }, cardId }, select: { id: true, kind: true } });
    const byId = new Map(owned.map((a) => [a.id, a.kind]));
    if (next.backgroundAssetId && byId.get(next.backgroundAssetId) !== CardAssetKind.AI_BACKGROUND) throw new AIServiceError("INVALID_INPUT");
    if (next.photo && byId.get(next.photo.assetId) !== CardAssetKind.PERSONAL_PHOTO) throw new AIServiceError("INVALID_INPUT");
  }
  if (card.customization.photo && !next.photo) next.photo = { ...card.customization.photo, visible: false };

  await prisma.card.update({
    where: { id: cardId },
    data: {
      recipientName,
      recipientType: input.recipientType as RecipientType,
      title: next.text.title.trim() || null,
      customMessage: next.text.mainMessage.trim(),
      customization: next,
    },
  });
}

/** Données de l'éditeur pour une carte IA appartenant à la session. */
export async function getAICardForEditor(cardId: string, guestSessionId: string) {
  const card = await prisma.card.findFirst({
    where: { id: cardId, guestSessionId, origin: CardOrigin.AI, status: CardStatus.DRAFT },
    select: { id: true, recipientName: true, recipientType: true, customization: true },
  });
  if (!card) return null;
  const custom = aiCustomizationSchema.safeParse(card.customization);
  if (!custom.success) return null;

  const [concept, lastConcept, lastBackground, photo] = await Promise.all([
    getLatestConcept(cardId),
    prisma.aIGeneration.findFirst({ where: { cardId, kind: AIGenerationKind.CARD_CONCEPT }, orderBy: { createdAt: "desc" }, select: { status: true, errorMessage: true } }),
    prisma.aIGeneration.findFirst({ where: { cardId, kind: AIGenerationKind.BACKGROUND_IMAGE }, orderBy: { createdAt: "desc" }, select: { status: true, errorMessage: true } }),
    custom.data.photo ? prisma.cardAsset.findFirst({ where: { id: custom.data.photo.assetId, cardId }, select: { id: true, width: true, height: true } }) : null,
  ]);

  return {
    id: card.id,
    recipientName: card.recipientName,
    recipientType: card.recipientType,
    customization: custom.data,
    variants: concept?.variants ?? [],
    artSummary: concept ? { concept: concept.artDirection.concept, style: concept.artDirection.graphicStyle, palette: concept.artDirection.palette.map((p) => p.hex) } : null,
    conceptStatus: lastConcept?.status ?? null,
    backgroundStatus: lastBackground?.status ?? null,
    photo,
  };
}

/** Lecture d'un fichier de carte, uniquement pour la session propriétaire. */
export async function getOwnedAssetFile(cardId: string, assetId: string, guestSessionId: string, deps?: Partial<AIDeps>) {
  const asset = await prisma.cardAsset.findFirst({
    where: { id: assetId, cardId, card: { guestSessionId } },
    select: { storageKey: true, mimeType: true },
  });
  if (!asset) return null;
  const bytes = await resolveDeps(deps).storage().get(asset.storageKey);
  return bytes ? { bytes, mimeType: asset.mimeType } : null;
}

/** Rendu assemblé (aperçu filigrané) à partir des calques séparés. */
export async function renderCardPreview(cardId: string, guestSessionId: string, deps?: Partial<AIDeps>) {
  const card = await getOwnedAIDraft(cardId, guestSessionId);
  const storage = resolveDeps(deps).storage();
  const c = card.customization;
  const load = async (assetId: string | null | undefined) => {
    if (!assetId) return null;
    const asset = await prisma.cardAsset.findFirst({ where: { id: assetId, cardId }, select: { storageKey: true } });
    return asset ? storage.get(asset.storageKey) : null;
  };
  const [background, photo] = await Promise.all([load(c.backgroundAssetId), load(c.photo?.assetId)]);
  return composeCard({ width: 900, height: 1200, background, photo, customization: c, watermark: "APERÇU · ForYou" });
}
