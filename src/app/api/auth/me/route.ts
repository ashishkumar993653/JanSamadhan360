// API route: GET /api/auth/me — Returns safe authenticated user profile (never passwordHash)
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionFromRequest } from "@/lib/auth";

export async function GET(req: Request) {
  try {
    const session = getSessionFromRequest(req);
    if (!session) {
      return NextResponse.json({ authenticated: false, user: null, demoRole: null }, { status: 200 });
    }

    if (!session.userId) {
      return NextResponse.json(
        { authenticated: false, user: null, demoRole: session.role },
        { status: 200 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { id: session.userId },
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

    if (!user) {
      return NextResponse.json(
        { authenticated: false, user: null, demoRole: session.role },
        { status: 200 }
      );
    }

    return NextResponse.json(
      {
        authenticated: true,
        user: {
          ...user,
          createdAt: user.createdAt.toISOString(),
        },
        demoRole: null,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("GET /api/auth/me error:", error);
    return NextResponse.json({ error: "Failed to check authentication." }, { status: 500 });
  }
}
