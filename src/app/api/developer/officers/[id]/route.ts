// API route: PATCH /api/developer/officers/[id] — DEVELOPER only
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { enforceRateLimit, parseJsonWithSizeLimit, sanitizeText } from "@/lib/security";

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
    if (!cleanId) return NextResponse.json({ error: "Invalid officer ID." }, { status: 400 });

    const data: Record<string, unknown> = {};
    if (body.name !== undefined) {
      const name = sanitizeText(body.name, 120);
      if (name) data.name = name;
    }
    if (body.designation !== undefined) {
      const des = sanitizeText(body.designation, 120);
      if (des) data.designation = des;
    }
    if (body.district !== undefined) {
      const dist = sanitizeText(body.district, 100);
      if (dist) data.district = dist;
    }
    if (body.department !== undefined) {
      const dept = sanitizeText(body.department, 80);
      if (dept) data.department = dept;
    }
    if (body.mobile !== undefined) {
      const mob = sanitizeText(body.mobile, 30);
      if (mob) data.mobile = mob;
    }
    if (body.email !== undefined) {
      const em = sanitizeText(body.email, 180);
      if (em) data.email = em;
    }
    if (typeof body.resolutionScore === "number" && Number.isFinite(body.resolutionScore)) {
      data.resolutionScore = Math.max(0, Math.min(100, Number(body.resolutionScore.toFixed(1))));
    }
    if (typeof body.avgSlaDays === "number" && Number.isFinite(body.avgSlaDays)) {
      data.avgSlaDays = Math.max(0.1, Math.min(365, Number(body.avgSlaDays.toFixed(1))));
    }

    const updated = await prisma.officer.update({ where: { id: cleanId }, data });
    return NextResponse.json(updated);
  } catch (error) {
    console.error("PATCH /api/developer/officers/[id] error:", error);
    return NextResponse.json({ error: "Failed to update officer." }, { status: 500 });
  }
}
