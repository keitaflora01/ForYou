import { getCurrentGuestSession } from "@/lib/guest-session";
import { renderCardPreview } from "@/services/ai/ai-card-orchestrator.service";
import { AIServiceError, logAIError } from "@/services/ai/errors";

/** Aperçu assemblé côté serveur (filigrané) : le téléchargement final reste soumis au paiement. */
export async function GET(_request: Request, ctx: RouteContext<"/api/cards/[cardId]/preview">) {
  const { cardId } = await ctx.params;
  const session = await getCurrentGuestSession();
  if (!session) return new Response("Introuvable", { status: 404 });

  try {
    const png = await renderCardPreview(cardId, session.id);
    return new Response(new Uint8Array(png), {
      headers: { "Content-Type": "image/png", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" },
    });
  } catch (error) {
    if (error instanceof AIServiceError && error.code === "NOT_FOUND") return new Response("Introuvable", { status: 404 });
    logAIError("preview", error);
    return new Response("Aperçu indisponible", { status: 500 });
  }
}
