// API route: PATCH & DELETE /api/developer/users/[id] — DEVELOPER only
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import {
  enforceRateLimit,
  parseJsonWithSizeLimit,
  sanitizeText,
  VALID_RBAC_ROLES,
} from "@/lib/security";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const limited = enforceRateLimit(req, "dev", 60);
  if (limited) return limited;

  const auth = requireRole(req, ["DEVELOPER"]);
  if (!auth.ok) return auth.response;

  const parsed = await parseJsonWithSizeLimit<Record<string, unknown>>(req, 32 * 1024);
  if (!parsed.ok) return parsed.response;
  const body = parsed.data;

  try {
    const { id } = await params;
    const cleanId = sanitizeText(id, 64);
    if (!cleanId) return NextResponse.json({ error: "Invalid user ID." }, { status: 400 });

    const data: Record<string, unknown> = {};
    if (body.name !== undefined) {
      const name = sanitizeText(body.name, 120);
      if (name.length >= 2) data.name = name;
    }
    if (body.phone !== undefined) {
      data.phone = sanitizeText(body.phone, 24) || null;
    }
    if (body.department !== undefined) {
      data.department = sanitizeText(body.department, 100) || null;
    }
    if (body.ward !== undefined) {
      data.ward = sanitizeText(body.ward, 100) || null;
    }
    if (body.role !== undefined) {
      const role = sanitizeText(body.role, 32).toUpperCase();
      if (!VALID_RBAC_ROLES.includes(role as (typeof VALID_RBAC_ROLES)[number])) {
        return NextResponse.json({ error: "Invalid role." }, { status: 400 });
      }
      if (auth.session.userId === cleanId && role !== "DEVELOPER") {
        return NextResponse.json(
          { error: "Cannot demote your own active DEVELOPER account." },
          { status: 400 }
        );
      }
      data.role = role;
    }

    const updated = await prisma.user.update({
      where: { id: cleanId },
      data,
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

    return NextResponse.json({ ...updated, createdAt: updated.createdAt.toISOString() });
  } catch (error) {
    console.error("PATCH /api/developer/users/[id] error:", error);
    return NextResponse.json({ error: "Failed to update user." }, { status: 500 });
  }
}

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const limited = enforceRateLimit(req, "dev", 60);
  if (limited) return limited;

  const auth = requireRole(req, ["DEVELOPER"]);
  if (!auth.ok) return auth.response;

  try {
    const { id } = await params;
    const cleanId = sanitizeText(id, 64);
    if (!cleanId) return NextResponse.json({ error: "Invalid user ID." }, { status: 400 });

    if (auth.session.userId === cleanId) {
      return NextResponse.json(
        { error: "Cannot delete your own currently logged-in DEVELOPER account." },
        { status: 400 }
      );
    }

    await prisma.user.delete({ where: { id: cleanId } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/developer/users/[id] error:", error);
    return NextResponse.json({ error: "Failed to delete user." }, { status: 500 });
  }
}
