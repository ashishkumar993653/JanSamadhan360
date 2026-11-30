// API route: PATCH & DELETE /api/developer/complaints/[id] — DEVELOPER only
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { buildAuditHash, sha256 } from "@/lib/hash";
import {
  enforceRateLimit,
  parseJsonWithSizeLimit,
  sanitizeText,
  VALID_CATEGORIES,
  VALID_COMPLAINT_STATUSES,
  VALID_SEVERITIES,
} from "@/lib/security";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const limited = enforceRateLimit(req, "dev", 60);
  if (limited) return limited;

  const auth = requireRole(req, ["DEVELOPER"]);
  if (!auth.ok) return auth.response;

  const parsed = await parseJsonWithSizeLimit<Record<string, unknown>>(req, 64 * 1024);
  if (!parsed.ok) return parsed.response;
  const body = parsed.data;

  try {
    const { id } = await params;
    const cleanId = sanitizeText(id, 64);
    if (!cleanId) return NextResponse.json({ error: "Invalid complaint ID." }, { status: 400 });

    const existing = await prisma.complaint.findUnique({
      where: { id: cleanId },
      include: { events: { orderBy: { timestamp: "desc" }, take: 1 } },
    });
    if (!existing) return NextResponse.json({ error: "Complaint not found." }, { status: 404 });

    const data: Record<string, unknown> = {};
    if (body.title !== undefined) {
      const title = sanitizeText(body.title, 180);
      if (title.length >= 3) data.title = title;
    }
    if (body.description !== undefined) {
      const desc = sanitizeText(body.description, 2000);
      if (desc) data.description = desc;
    }
    if (body.address !== undefined) {
      data.address = sanitizeText(body.address, 250) || existing.address;
    }
    if (body.wardNo !== undefined) {
      data.wardNo = sanitizeText(body.wardNo, 100) || null;
    }
    if (body.category !== undefined) {
      const cat = sanitizeText(body.category, 64);
      if (VALID_CATEGORIES.includes(cat as (typeof VALID_CATEGORIES)[number])) {
        data.category = cat;
      }
    }
    if (body.severity !== undefined) {
      const sev = sanitizeText(body.severity, 32);
      if (VALID_SEVERITIES.includes(sev as (typeof VALID_SEVERITIES)[number])) {
        data.severity = sev;
      }
    }
    if (body.status !== undefined) {
      const st = sanitizeText(body.status, 48);
      if (VALID_COMPLAINT_STATUSES.includes(st as (typeof VALID_COMPLAINT_STATUSES)[number])) {
        data.status = st;
      }
    }
    if (typeof body.isDoubleBilling === "boolean") {
      data.isDoubleBilling = body.isDoubleBilling;
    }
    if (body.officerId !== undefined) {
      const oid = sanitizeText(body.officerId, 64);
      if (!oid) {
        data.officerId = null;
      } else {
        const officer = await prisma.officer.findUnique({ where: { id: oid }, select: { id: true } });
        if (!officer) return NextResponse.json({ error: "Officer not found." }, { status: 400 });
        data.officerId = officer.id;
      }
    }

    const now = new Date();
    const prevHash = existing.events[0]?.currentHash || existing.timelineHash || sha256("genesis");
    const actor = auth.session.name || "Developer Super-Admin";
    const action = "DEVELOPER_ADMIN_OVERRIDE";
    const newHash = buildAuditHash(prevHash, now, action, actor);
    data.timelineHash = newHash;

    const updated = await prisma.complaint.update({
      where: { id: cleanId },
      data: {
        ...data,
        events: {
          create: {
            timestamp: now,
            action,
            performedBy: actor,
            notes: `Super-Admin updated grievance fields (${Object.keys(data).filter((k) => k !== "timelineHash").join(", ") || "metadata"}).`,
            previousHash: prevHash,
            currentHash: newHash,
          },
        },
      },
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error("PATCH /api/developer/complaints/[id] error:", error);
    return NextResponse.json({ error: "Failed to update complaint." }, { status: 500 });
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
    if (!cleanId) return NextResponse.json({ error: "Invalid complaint ID." }, { status: 400 });

    await prisma.$transaction([
      prisma.complaintAuditLog.deleteMany({ where: { complaintId: cleanId } }),
      prisma.complaint.delete({ where: { id: cleanId } }),
    ]);

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/developer/complaints/[id] error:", error);
    return NextResponse.json({ error: "Failed to delete complaint." }, { status: 500 });
  }
}
