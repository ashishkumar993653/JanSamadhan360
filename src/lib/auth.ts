// Signed HttpOnly RBAC Session Cookie & scryptSync Password Hashing helpers
import crypto from "crypto";
import { NextResponse } from "next/server";

export const SESSION_COOKIE_NAME = "js360_demo_session";

export const VALID_SESSION_ROLES = [
  "PUBLIC",
  "CITIZEN",
  "OFFICER",
  "CONTRACTOR",
  "CM_COMMAND",
  "JUDICIAL",
  "DEVELOPER",
] as const;

export type SessionRole = (typeof VALID_SESSION_ROLES)[number];

export const ACCOUNT_ROLES = [
  "CITIZEN",
  "OFFICER",
  "CONTRACTOR",
  "CM_COMMAND",
  "JUDICIAL",
  "DEVELOPER",
] as const;

export type AccountRole = (typeof ACCOUNT_ROLES)[number];

export const PUBLIC_SIGNUP_ROLES = [
  "CITIZEN",
  "OFFICER",
  "CONTRACTOR",
  "CM_COMMAND",
  "JUDICIAL",
] as const;

export type PublicSignupRole = (typeof PUBLIC_SIGNUP_ROLES)[number];

export const ROLE_REDIRECT_MAP: Record<SessionRole, string> = {
  PUBLIC: "/public",
  CITIZEN: "/citizen",
  OFFICER: "/officer",
  CONTRACTOR: "/contractor",
  CM_COMMAND: "/command-center",
  JUDICIAL: "/judicial",
  DEVELOPER: "/developer",
};

export interface SessionPayload {
  role: SessionRole;
  userId?: string;
  name?: string;
  email?: string;
  iat: number;
  exp: number;
}

const globalForAuth = globalThis as unknown as {
  __js360SessionSecret?: string;
};

const PLACEHOLDER_SECRET_PATTERNS = [
  "replace_with",
  "changeme",
  "placeholder",
  "your_secret",
  "example_secret",
];

function getSessionSecret(): string {
  const configured = process.env.SESSION_SECRET?.trim();
  if (configured !== undefined) {
    const lower = configured.toLowerCase();
    if (
      configured.length < 16 ||
      PLACEHOLDER_SECRET_PATTERNS.some((pattern) => lower.includes(pattern))
    ) {
      throw new Error(
        "Insecure SESSION_SECRET configured. Provide a random secret of at least 16 characters."
      );
    }
    return configured;
  }
  if (!globalForAuth.__js360SessionSecret) {
    globalForAuth.__js360SessionSecret = crypto
      .createHash("sha256")
      .update(`${process.cwd()}|jansamadhan360-local-rbac-key`)
      .digest("hex");
  }
  return globalForAuth.__js360SessionSecret;
}

function signPayload(encodedPayload: string): string {
  return crypto
    .createHmac("sha256", getSessionSecret())
    .update(encodedPayload)
    .digest("base64url");
}

/**
 * Hash password with Node's built-in scryptSync + random 16-byte salt.
 */
export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

/**
 * Constant-time verification against a salted scryptSync hash.
 */
export function verifyPassword(password: string, storedHash: string): boolean {
  if (!password || !storedHash || typeof storedHash !== "string") return false;
  const parts = storedHash.split(":");
  if (parts.length !== 2) return false;

  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;

  try {
    const derivedBuf = crypto.scryptSync(password, salt, 64);
    const expectedBuf = Buffer.from(expectedHex, "hex");
    if (derivedBuf.length !== expectedBuf.length) return false;
    return crypto.timingSafeEqual(derivedBuf, expectedBuf);
  } catch {
    return false;
  }
}

export function createSignedSessionToken(
  roleOrData:
    | SessionRole
    | { role: SessionRole; userId?: string; name?: string; email?: string },
  ttlSeconds: number = 60 * 60 * 12
): string {
  const nowSec = Math.floor(Date.now() / 1000);
  const data = typeof roleOrData === "string" ? { role: roleOrData } : roleOrData;
  const payload: SessionPayload = {
    role: data.role,
    ...(data.userId ? { userId: data.userId } : {}),
    ...(data.name ? { name: data.name } : {}),
    ...(data.email ? { email: data.email } : {}),
    iat: nowSec,
    exp: nowSec + ttlSeconds,
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = signPayload(encoded);
  return `${encoded}.${sig}`;
}

export function setSessionCookie(res: NextResponse, token: string): void {
  res.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 12,
  });
}

export function clearSessionCookie(res: NextResponse): void {
  res.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

export function verifySignedSessionToken(token: string | undefined | null): SessionPayload | null {
  if (!token || typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;

  const [encoded, providedSig] = parts;
  if (!encoded || !providedSig) return null;

  const expectedSig = signPayload(encoded);
  const providedBuf = Buffer.from(providedSig, "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");

  if (providedBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(providedBuf, expectedBuf)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as SessionPayload;
    if (!parsed || !VALID_SESSION_ROLES.includes(parsed.role)) return null;
    if (typeof parsed.exp !== "number" || parsed.exp < Math.floor(Date.now() / 1000)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function parseCookieHeader(cookieHeader: string | null, name: string): string | null {
  if (!cookieHeader) return null;
  const pairs = cookieHeader.split(";");
  for (const pair of pairs) {
    const idx = pair.indexOf("=");
    if (idx === -1) continue;
    const k = pair.slice(0, idx).trim();
    if (k === name) {
      return decodeURIComponent(pair.slice(idx + 1).trim());
    }
  }
  return null;
}

export function getSessionFromRequest(req: Request): SessionPayload | null {
  const rawToken = parseCookieHeader(req.headers.get("cookie"), SESSION_COOKIE_NAME);
  return verifySignedSessionToken(rawToken);
}

/**
 * Verifies the signed HttpOnly role cookie and rejects missing/unauthorized roles with HTTP 403.
 */
export function requireRole(
  req: Request,
  allowedRoles: SessionRole[]
): { ok: true; session: SessionPayload } | { ok: false; response: NextResponse } {
  const session = getSessionFromRequest(req);
  if (!session) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Forbidden: valid signed portal role session required. Please log in or switch portal via Demo Quick-Switch Bar." },
        { status: 403 }
      ),
    };
  }

  if (!allowedRoles.includes(session.role)) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          error: `Forbidden: current role (${session.role}) is not authorized for this action. Required: ${allowedRoles.join(" or ")}.`,
        },
        { status: 403 }
      ),
    };
  }

  return { ok: true, session };
}
