// API route: POST /api/auth/login — Rate-limited (10/min per IP) credential check + signed HttpOnly cookie
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  ACCOUNT_ROLES,
  AccountRole,
  createSignedSessionToken,
  ROLE_REDIRECT_MAP,
  setSessionCookie,
  verifyPassword,
} from "@/lib/auth";
import { enforceRateLimit, parseJsonWithSizeLimit, sanitizeText } from "@/lib/security";

export async function POST(req: Request) {
  const limited = enforceRateLimit(req, "auth", 10);
  if (limited) return limited;

  const parsed = await parseJsonWithSizeLimit<Record<string, unknown>>(req, 16 * 1024);
  if (!parsed.ok) return parsed.response;
  const body = parsed.data;

  try {
    const email = sanitizeText(body.email, 180).toLowerCase();
    const password = typeof body.password === "string" ? body.password : "";

    if (!email || !password) {
      return NextResponse.json({ error: "Email and password are required." }, { status: 400 });
    }

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || !verifyPassword(password, user.passwordHash)) {
      return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
    }

    const role: AccountRole = ACCOUNT_ROLES.includes(user.role as AccountRole)
      ? (user.role as AccountRole)
      : "CITIZEN";

    const token = createSignedSessionToken({
      role,
      userId: user.id,
      name: user.name,
      email: user.email,
    });

    const res = NextResponse.json(
      {
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          phone: user.phone,
          role,
          department: user.department,
          ward: user.ward,
          createdAt: user.createdAt.toISOString(),
        },
        redirectTo: ROLE_REDIRECT_MAP[role],
      },
      { status: 200 }
    );
    setSessionCookie(res, token);
    return res;
  } catch (error) {
    console.error("POST /api/auth/login error:", error);
    return NextResponse.json({ error: "Login failed. Please try again." }, { status: 500 });
  }
}
