// API route: PATCH /api/developer/tenders/[id] — DEVELOPER only
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import {
  enforceRateLimit,
  parseJsonWithSizeLimit,
  sanitizeText,
  VALID_TENDER_STATUSES,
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
    if (!cleanId) return NextResponse.json({ error: "Invalid tender ID." }, { status: 400 });

    const data: Record<string, unknown> = {};
    if (body.workName !== undefined) {
      const wn = sanitizeText(body.workName, 250);
      if (wn) data.workName = wn;
    }
    if (body.status !== undefined) {
      const st = sanitizeText(body.status, 32).toUpperCase();
      if (VALID_TENDER_STATUSES.includes(st as (typeof VALID_TENDER_STATUSES)[number])) {
        data.status = st;
      }
    }
    if (typeof body.dlpYears === "number" && Number.isFinite(body.dlpYears)) {
      data.dlpYears = Math.max(0, Math.min(20, Math.round(body.dlpYears)));
    }
    if (typeof body.allocatedBudget === "number" && Number.isFinite(body.allocatedBudget)) {
      data.allocatedBudget = Math.max(0, body.allocatedBudget);
    }
    if (typeof body.dlpExpiryDate === "string") {
      const d = new Date(body.dlpExpiryDate);
      if (!Number.isNaN(d.getTime())) data.dlpExpiryDate = d;
    }

    const updated = await prisma.tender.update({ where: { id: cleanId }, data });
    return NextResponse.json(updated);
  } catch (error) {
    console.error("PATCH /api/developer/tenders/[id] error:", error);
    return NextResponse.json({ error: "Failed to update tender." }, { status: 500 });
  }
}
