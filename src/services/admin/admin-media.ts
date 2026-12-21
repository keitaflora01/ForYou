import "server-only";

import { randomUUID } from "node:crypto";
import { extensionFor, ImageValidationError, validateImageBytes } from "@/lib/image-validation";
import { getStorage } from "@/lib/storage";
import { AdminError } from "./admin-common";

const MAX_PUBLIC_IMAGE_BYTES = 5 * 1024 * 1024;

/**
 * Enregistre une image publique (modèle ou catégorie) dans le stockage existant.
 * Validation réelle du contenu (signature + décodage), clé unique : jamais d'écrasement.
 */
export async function storePublicImage(file: File, folder: "templates" | "categories"): Promise<string> {
  if (file.size > MAX_PUBLIC_IMAGE_BYTES) throw new AdminError("L’image dépasse 5 Mo.");
  let image;
  try {
    image = await validateImageBytes(Buffer.from(await file.arrayBuffer()), MAX_PUBLIC_IMAGE_BYTES);
  } catch (error) {
    if (error instanceof ImageValidationError) throw new AdminError(error.message);
    throw error;
  }
  const key = `public/${folder}/${randomUUID()}.${extensionFor(image.mimeType)}`;
  await getStorage().put(key, image.bytes, image.mimeType);
  return key;
}

/** Fichier image présent dans un FormData (null si aucun fichier choisi). */
export function imageFromForm(form: FormData, name: string): File | null {
  const value = form.get(name);
  return value instanceof File && value.size > 0 ? value : null;
}
