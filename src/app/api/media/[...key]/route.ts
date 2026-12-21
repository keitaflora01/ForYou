import { isPublicMediaKey } from "@/lib/media";
import { getStorage } from "@/lib/storage";
import { sniffImageType } from "@/lib/image-validation";

/** Sert uniquement les images PUBLIQUES (modèles, catégories). Les fichiers des cartes ne passent jamais ici. */
export async function GET(_request: Request, ctx: RouteContext<"/api/media/[...key]">) {
  const { key: parts } = await ctx.params;
  const key = parts.join("/");
  if (!isPublicMediaKey(key)) return new Response("Introuvable", { status: 404 });

  let bytes: Buffer | null = null;
  try {
    bytes = await getStorage().get(key);
  } catch {
    bytes = null;
  }
  const mime = bytes ? sniffImageType(bytes) : null;
  if (!bytes || !mime) return new Response("Introuvable", { status: 404 });

  return new Response(new Uint8Array(bytes), {
    headers: {
      "Content-Type": mime,
      // Les clés sont uniques (UUID) : un remplacement d'image crée une nouvelle clé.
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
