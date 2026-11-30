// API route: PATCH /api/contractors/[id] — CM_COMMAND-only blacklist / show-cause actions
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { enforceRateLimit, parseJsonWithSizeLimit, sanitizeText } from "@/lib/security";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const limited = enforceRateLimit(req, "write", 30);
  if (limited) return limited;

  const auth = requireRole(req, ["CM_COMMAND"]);
  if (!auth.ok) return auth.response;

  const parsed = await parseJsonWithSizeLimit<Record<string, unknown>>(req, 64 * 1024);
  if (!parsed.ok) return parsed.response;
  const body = parsed.data;

  try {
    const { id } = await params;
    const cleanId = sanitizeText(id, 64);
    if (!cleanId) return NextResponse.json({ error: "Invalid contractor ID." }, { status: 400 });

    const data: Record<string, unknown> = {};
    if (typeof body.isBlacklisted === "boolean") {
      data.isBlacklisted = body.isBlacklisted;
    }
    if (body.blacklistReason !== undefined) {
      data.blacklistReason =
        body.blacklistReason === null ? null : sanitizeText(body.blacklistReason, 1000);
    }
    if (typeof body.performanceScore === "number" && Number.isFinite(body.performanceScore)) {
      data.performanceScore = Math.max(0, Math.min(100, body.performanceScore));
    }

    const updated = await prisma.contractor.update({
      where: { id: cleanId },
      data,
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error("PATCH contractor error:", error);
    return NextResponse.json({ error: "Failed to update contractor." }, { status: 500 });
  }
}
