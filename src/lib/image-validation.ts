import { createHash } from "node:crypto";
import sharp from "sharp";

export type SupportedImageMime = "image/jpeg" | "image/png" | "image/webp";

export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
const MIN_DIMENSION = 200;
const MAX_DIMENSION = 8000;
const MAX_PIXELS = 40_000_000;

export type ValidatedImage = {
  bytes: Buffer;
  mimeType: SupportedImageMime;
  width: number;
  height: number;
  sizeBytes: number;
  sha256: string;
};

export class ImageValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ImageValidationError";
  }
}

/** Détecte le type réel à partir des octets (signature), sans faire confiance au navigateur. */
export function sniffImageType(bytes: Uint8Array): SupportedImageMime | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 &&
    bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a
  ) return "image/png";
  if (
    bytes.length >= 12 &&
    String.fromCharCode(...bytes.subarray(0, 4)) === "RIFF" &&
    String.fromCharCode(...bytes.subarray(8, 12)) === "WEBP"
  ) return "image/webp";
  return null;
}

const formatToMime: Record<string, SupportedImageMime> = { jpeg: "image/jpeg", png: "image/png", webp: "image/webp" };

export function extensionFor(mime: SupportedImageMime): string {
  return mime === "image/jpeg" ? "jpg" : mime === "image/png" ? "png" : "webp";
}

/**
 * Valide une image : taille, signature binaire, décodage réel par sharp, dimensions.
 * Les octets d'origine sont conservés tels quels (aucune ré-encodage).
 */
export async function validateImageBytes(bytes: Buffer, maxBytes = MAX_PHOTO_BYTES): Promise<ValidatedImage> {
  if (bytes.length === 0) throw new ImageValidationError("Le fichier est vide.");
  if (bytes.length > maxBytes) {
    throw new ImageValidationError(`La photo dépasse la taille maximale de ${Math.round(maxBytes / 1024 / 1024)} Mo.`);
  }
  const mimeType = sniffImageType(bytes);
  if (!mimeType) throw new ImageValidationError("Format non pris en charge. Utilisez une photo JPEG, PNG ou WebP.");

  let metadata: Awaited<ReturnType<ReturnType<typeof sharp>["metadata"]>>;
  try {
    metadata = await sharp(bytes, { limitInputPixels: MAX_PIXELS, failOn: "error" }).metadata();
  } catch {
    throw new ImageValidationError("Cette image est illisible ou corrompue.");
  }
  if (!metadata.format || formatToMime[metadata.format] !== mimeType) {
    throw new ImageValidationError("Le contenu du fichier ne correspond pas à son format.");
  }
  const { width, height } = metadata;
  if (!width || !height) throw new ImageValidationError("Dimensions de l’image introuvables.");
  if (Math.min(width, height) < MIN_DIMENSION) throw new ImageValidationError("La photo est trop petite (200 px minimum).");
  if (Math.max(width, height) > MAX_DIMENSION) throw new ImageValidationError("La photo est trop grande (8000 px maximum).");

  return {
    bytes,
    mimeType,
    width,
    height,
    sizeBytes: bytes.length,
    sha256: createHash("sha256").update(bytes).digest("hex"),
  };
}

/** Valide un fichier issu d'un FormData. Retourne null si aucun fichier n'a été fourni. */
export async function validateUploadedPhoto(value: FormDataEntryValue | null): Promise<ValidatedImage | null> {
  if (value === null || value === "") return null;
  if (typeof value === "string") throw new ImageValidationError("Le fichier envoyé est invalide.");
  if (value.size === 0) return null;
  if (value.size > MAX_PHOTO_BYTES) {
    throw new ImageValidationError(`La photo dépasse la taille maximale de ${MAX_PHOTO_BYTES / 1024 / 1024} Mo.`);
  }
  return validateImageBytes(Buffer.from(await value.arrayBuffer()));
}
