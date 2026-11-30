// API route: PATCH /api/developer/contractors/[id] — DEVELOPER only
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
    if (!cleanId) return NextResponse.json({ error: "Invalid contractor ID." }, { status: 400 });

    const data: Record<string, unknown> = {};
    if (body.companyName !== undefined) {
      const name = sanitizeText(body.companyName, 160);
      if (name) data.companyName = name;
    }
    if (body.ownerName !== undefined) {
      const owner = sanitizeText(body.ownerName, 120);
      if (owner) data.ownerName = owner;
    }
    if (body.contactPhone !== undefined) {
      const phone = sanitizeText(body.contactPhone, 30);
      if (phone) data.contactPhone = phone;
    }
    if (typeof body.performanceScore === "number" && Number.isFinite(body.performanceScore)) {
      data.performanceScore = Math.max(0, Math.min(100, Number(body.performanceScore.toFixed(1))));
    }
    if (typeof body.isBlacklisted === "boolean") {
      data.isBlacklisted = body.isBlacklisted;
    }
    if (body.blacklistReason !== undefined) {
      data.blacklistReason =
        body.blacklistReason === null ? null : sanitizeText(body.blacklistReason, 1000) || null;
    }

    const updated = await prisma.contractor.update({ where: { id: cleanId }, data });
    return NextResponse.json(updated);
  } catch (error) {
    console.error("PATCH /api/developer/contractors/[id] error:", error);
    return NextResponse.json({ error: "Failed to update contractor." }, { status: 500 });
  }
}
