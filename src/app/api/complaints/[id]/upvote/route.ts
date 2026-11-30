// API: POST /api/complaints/[id]/upvote — Rate-limited & protected against Judicial read-only role
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { enforceRateLimit, sanitizeText } from "@/lib/security";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const limited = enforceRateLimit(req, "write", 30);
  if (limited) return limited;

  const auth = requireRole(req, ["PUBLIC", "CITIZEN", "OFFICER", "CONTRACTOR", "CM_COMMAND"]);
  if (!auth.ok) return auth.response;

  try {
    const { id } = await params;
    const cleanId = sanitizeText(id, 64);
    if (!cleanId) return NextResponse.json({ error: "Invalid grievance ID." }, { status: 400 });

    const updated = await prisma.complaint.update({
      where: { id: cleanId },
      data: { upvotesCount: { increment: 1 } },
      select: { upvotesCount: true },
    });
    return NextResponse.json(updated);
  } catch (error) {
    console.error("Upvote error:", error);
    return NextResponse.json({ error: "Failed to record upvote." }, { status: 500 });
  }
}
