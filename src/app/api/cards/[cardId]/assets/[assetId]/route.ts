import { getCurrentGuestSession } from "@/lib/guest-session";
import { getOwnedAssetFile } from "@/services/ai/ai-card-orchestrator.service";

/** Sert une photo originale ou un décor généré, uniquement à la session propriétaire de la carte. */
export async function GET(_request: Request, ctx: RouteContext<"/api/cards/[cardId]/assets/[assetId]">) {
  const { cardId, assetId } = await ctx.params;
  const notFound = () => new Response("Introuvable", { status: 404, headers: { "Cache-Control": "no-store" } });

  const session = await getCurrentGuestSession();
  if (!session) return notFound();

  const file = await getOwnedAssetFile(cardId, assetId, session.id);
  if (!file) return notFound();

  return new Response(new Uint8Array(file.bytes), {
    headers: {
      "Content-Type": file.mimeType,
      "Content-Length": String(file.bytes.length),
      "Cache-Control": "private, max-age=3600",
      "X-Content-Type-Options": "nosniff",
      "Content-Disposition": "inline",
    },
  });
}
