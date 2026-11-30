import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const SECURITY_HEADERS: Record<string, string> = {
  "X-Frame-Options": "DENY",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(self), geolocation=(self), microphone=(self)",
  "X-DNS-Prefetch-Control": "off",
  "Cross-Origin-Opener-Policy": "same-origin",
  "X-Permitted-Cross-Domain-Policies": "none",
  "Strict-Transport-Security": "max-age=63072000; includeSubDomains; preload",
};

function applySecurityHeaders(res: NextResponse): NextResponse {
  for (const [key, value] of Object.entries(SECURITY_HEADERS)) {
    res.headers.set(key, value);
  }
  return res;
}

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // Enforce strict read-only protection on Judicial routes (block all non-GET methods with HTTP 405)
  if (
    (pathname === "/judicial" ||
      pathname.startsWith("/judicial/") ||
      pathname === "/api/judicial" ||
      pathname.startsWith("/api/judicial/")) &&
    req.method !== "GET"
  ) {
    const blocked = NextResponse.json(
      { error: "Method Not Allowed: Judicial Portal is strictly read-only." },
      {
        status: 405,
        headers: {
          Allow: "GET",
        },
      }
    );
    return applySecurityHeaders(blocked);
  }

  // Enforce same-origin check on state-changing API routes
  if (
    pathname.startsWith("/api/") &&
    ["POST", "PUT", "PATCH", "DELETE"].includes(req.method)
  ) {
    const origin = req.headers.get("origin");
    const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
    if (origin && host) {
      try {
        if (new URL(origin).host.toLowerCase() !== host.toLowerCase()) {
          return applySecurityHeaders(
            NextResponse.json(
              { error: "Cross-origin API mutation rejected." },
              { status: 403 }
            )
          );
        }
      } catch {
        return applySecurityHeaders(
          NextResponse.json({ error: "Invalid Origin header." }, { status: 403 })
        );
      }
    }
  }

  return applySecurityHeaders(NextResponse.next());
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
