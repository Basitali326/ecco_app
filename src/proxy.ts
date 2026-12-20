import { NextResponse, type NextRequest } from "next/server";

// Fast cookie-presence check so signed-out visitors go straight to /login.
// The real check (signature, expiry, active user) happens on the server for every page and API call.
export function proxy(req: NextRequest) {
  const hasSession = req.cookies.has("ecoo_session");
  const { pathname } = req.nextUrl;

  if (!hasSession && !pathname.startsWith("/login")) {
    if (pathname.startsWith("/api/")) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
    return NextResponse.redirect(new URL("/login", req.url));
  }
  return NextResponse.next();
}

export const config = {
  // Everything except the login API, Next internals and public assets.
  matcher: ["/((?!api/auth/login|_next/static|_next/image|favicon.ico|logo.webp|manifest.webmanifest|icon.png).*)"],
};
