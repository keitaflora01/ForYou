import { NextResponse, type NextRequest } from "next/server";

/**
 * Filtre préalable de l'administration : sans cookie de session admin, on redirige
 * vers la connexion (pages) ou on refuse (API). La vérification complète (session
 * en base + rôle ADMIN) est faite côté serveur dans chaque page, action et route.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isAlias = pathname === "/gestion_foryou" || pathname.startsWith("/gestion_foryou/");
  const adminPath = isAlias ? pathname.replace(/^\/gestion_foryou(?=\/|$)/, "/admin") : pathname;
  if (adminPath === "/admin/login" || pathname.startsWith("/api/admin/auth/")) {
    const requestHeaders = new Headers(request.headers);
    requestHeaders.set("x-pathname", adminPath);
    return NextResponse.next({ request: { headers: requestHeaders } });
  }
  if (request.cookies.has("foryou_admin")) {
    const requestHeaders = new Headers(request.headers);
    requestHeaders.set("x-pathname", adminPath);
    return NextResponse.next({ request: { headers: requestHeaders } });
  }

  if (pathname.startsWith("/api/admin")) {
    return NextResponse.json({ error: "Authentification requise" }, { status: 401 });
  }
  return NextResponse.redirect(new URL("/gestion_foryou/login", request.url));
}

export const config = {
  matcher: ["/admin/:path*", "/gestion_foryou/:path*", "/api/admin/:path*"],
};
