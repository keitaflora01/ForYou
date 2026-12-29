import "server-only";

import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getAdminFromToken, type AdminIdentity } from "@/services/admin/admin-auth.service";

/** Cookie de session administrateur (distinct du cookie anonyme « foryou_guest »). */
export const ADMIN_COOKIE = "foryou_admin";

export function adminCookieOptions(expires: Date) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict" as const,
    path: "/",
    expires,
  };
}

/** Administrateur de la requête courante (mémorisé pour la durée de la requête). */
export const getCurrentAdmin = cache(async (): Promise<AdminIdentity | null> => {
  const store = await cookies();
  return getAdminFromToken(store.get(ADMIN_COOKIE)?.value);
});

/**
 * Garde obligatoire de chaque page, Server Action et Route Handler d'administration.
 * Redirige vers la connexion si la session est absente, expirée ou sans rôle ADMIN.
 */
export async function requireAdmin(): Promise<AdminIdentity> {
  const admin = await getCurrentAdmin();
  if (!admin) redirect("/gestion_foryou/login");
  return admin;
}

/** Vérifie que la requête POST provient du même site (protection CSRF des Route Handlers). */
export function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}
