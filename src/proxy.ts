import { NextResponse, type NextRequest } from "next/server";

/**
 * Filtre préalable de l'administration : sans cookie de session admin, on redirige
 * vers la connexion (pages) ou on refuse (API). La vérification complète (session
 * en base + rôle ADMIN) est faite côté serveur dans chaque page, action et route.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pathname === "/admin/login" || pathname.startsWith("/api/admin/auth/")) {
    const requestHeaders = new Headers(request.headers);
    requestHeaders.set("x-pathname", pathname);
    return NextResponse.next({ request: { headers: requestHeaders } });
  }
  if (request.cookies.has("foryou_admin")) {
    const requestHeaders = new Headers(request.headers);
    requestHeaders.set("x-pathname", pathname);
    return NextResponse.next({ request: { headers: requestHeaders } });
  }

  if (pathname.startsWith("/api/admin")) {
    return NextResponse.json({ error: "Authentification requise" }, { status: 401 });
  }
  return NextResponse.redirect(new URL("/admin/login", request.url));
}

export const config = {
  matcher: ["/admin/:path*", "/api/admin/:path*"],
};
