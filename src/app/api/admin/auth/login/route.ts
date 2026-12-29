import { cookies } from "next/headers";
import { ADMIN_COOKIE, adminCookieOptions, isSameOrigin } from "@/lib/admin-auth";
import { loginAdmin } from "@/services/admin/admin-auth.service";

/** Connexion administrateur (formulaire HTML, fonctionne sans JavaScript). */
export async function POST(request: Request) {
  const back = (error: string) =>
    Response.redirect(new URL(`/gestion_foryou/login?error=${encodeURIComponent(error)}`, request.url), 303);

  if (!isSameOrigin(request)) return new Response("Origine refusée", { status: 403 });

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return back("Requête invalide.");
  }
  const result = await loginAdmin(String(form.get("email") ?? ""), String(form.get("password") ?? ""), request.headers.get("user-agent"));
  if (!result.ok) return back(result.error);

  (await cookies()).set(ADMIN_COOKIE, result.token, adminCookieOptions(result.expiresAt));
  return Response.redirect(new URL("/gestion_foryou", request.url), 303);
}
