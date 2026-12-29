import { cookies } from "next/headers";
import { ADMIN_COOKIE, isSameOrigin } from "@/lib/admin-auth";
import { revokeAdminToken } from "@/services/admin/admin-auth.service";

/** Déconnexion : révoque la session en base puis supprime le cookie. */
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return new Response("Origine refusée", { status: 403 });
  const store = await cookies();
  await revokeAdminToken(store.get(ADMIN_COOKIE)?.value);
  store.delete(ADMIN_COOKIE);
  return Response.redirect(new URL("/gestion_foryou/login?loggedOut=1", request.url), 303);
}
