// API route: POST /api/auth/register — creates User in Prisma & issues signed HttpOnly session cookie
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  createSignedSessionToken,
  hashPassword,
  PUBLIC_SIGNUP_ROLES,
  PublicSignupRole,
  ROLE_REDIRECT_MAP,
  setSessionCookie,
} from "@/lib/auth";
import { enforceRateLimit, parseJsonWithSizeLimit, sanitizeText } from "@/lib/security";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(req: Request) {
  const limited = enforceRateLimit(req, "auth", 15);
  if (limited) return limited;

  const parsed = await parseJsonWithSizeLimit<Record<string, unknown>>(req, 32 * 1024);
  if (!parsed.ok) return parsed.response;
  const body = parsed.data;

  try {
    const name = sanitizeText(body.name, 120);
    const email = sanitizeText(body.email, 180).toLowerCase();
    const phone = sanitizeText(body.phone, 24) || null;
    const rawRole = sanitizeText(body.role, 32).toUpperCase();
    const department = sanitizeText(body.department, 100) || null;
    const ward = sanitizeText(body.ward, 100) || null;
    const password = typeof body.password === "string" ? body.password : "";

    if (name.length < 2) {
      return NextResponse.json({ error: "Full name must be at least 2 characters." }, { status: 400 });
    }
    if (!EMAIL_REGEX.test(email)) {
      return NextResponse.json({ error: "Please enter a valid email address." }, { status: 400 });
    }
    if (password.length < 8 || password.length > 128 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
      return NextResponse.json(
        { error: "Password must be 8–128 characters and include both letters and numbers." },
        { status: 400 }
      );
    }

    // Never allow public self-registration as DEVELOPER
    const role: PublicSignupRole = PUBLIC_SIGNUP_ROLES.includes(rawRole as PublicSignupRole)
      ? (rawRole as PublicSignupRole)
      : "CITIZEN";

    const existing = await prisma.user.findUnique({ where: { email }, select: { id: true } });
    if (existing) {
      return NextResponse.json(
        { error: "An account with this email already exists." },
        { status: 409 }
      );
    }

    const passwordHash = hashPassword(password);
    const created = await prisma.user.create({
      data: {
        name,
        email,
        phone,
        passwordHash,
        role,
        department,
        ward,
      },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        department: true,
        ward: true,
        createdAt: true,
      },
    });

    const token = createSignedSessionToken({
      role,
      userId: created.id,
      name: created.name,
      email: created.email,
    });

    const res = NextResponse.json(
      {
        user: {
          ...created,
          createdAt: created.createdAt.toISOString(),
        },
        redirectTo: ROLE_REDIRECT_MAP[role],
      },
      { status: 201 }
    );
    setSessionCookie(res, token);
    return res;
  } catch (error) {
    console.error("POST /api/auth/register error:", error);
    return NextResponse.json({ error: "Registration failed. Please try again." }, { status: 500 });
  }
}
