// API route: GET & POST /api/auth/demo-session — issues HMAC-SHA256 signed HttpOnly SameSite=Lax cookie
import { NextResponse } from "next/server";
import {
  createSignedSessionToken,
  getSessionFromRequest,
  SessionRole,
  setSessionCookie,
  VALID_SESSION_ROLES,
} from "@/lib/auth";
import { enforceRateLimit, parseJsonWithSizeLimit } from "@/lib/security";

const ROLE_ALIASES: Record<string, SessionRole> = {
  public: "PUBLIC",
  citizen: "CITIZEN",
  officer: "OFFICER",
  contractor: "CONTRACTOR",
  command: "CM_COMMAND",
  cm_command: "CM_COMMAND",
  judicial: "JUDICIAL",
};

export async function GET(req: Request) {
  const session = getSessionFromRequest(req);
  if (!session) {
    return NextResponse.json({ authenticated: false, role: null }, { status: 200 });
  }
  return NextResponse.json({ authenticated: true, role: session.role }, { status: 200 });
}

export async function POST(req: Request) {
  const limited = enforceRateLimit(req, "auth", 60);
  if (limited) return limited;

  const parsed = await parseJsonWithSizeLimit<{ role?: unknown }>(req, 16 * 1024);
  if (!parsed.ok) return parsed.response;

  const rawRole = typeof parsed.data.role === "string" ? parsed.data.role.trim() : "";
  if (rawRole.toUpperCase() === "DEVELOPER") {
    return NextResponse.json(
      { error: "Forbidden: Developer access requires password login." },
      { status: 403 }
    );
  }

  const normalized =
    VALID_SESSION_ROLES.includes(rawRole as SessionRole) && rawRole !== "DEVELOPER"
      ? (rawRole as SessionRole)
      : ROLE_ALIASES[rawRole.toLowerCase()];

  if (!normalized) {
    return NextResponse.json({ error: "Invalid portal role requested." }, { status: 400 });
  }

  const token = createSignedSessionToken({ role: normalized });
  const res = NextResponse.json({ ok: true, role: normalized }, { status: 200 });
  setSessionCookie(res, token);
  return res;
}
