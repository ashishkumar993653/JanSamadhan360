// API route: GET & PATCH /api/complaints/[id] — RBAC-protected transitions + SHA-256 audit append
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { buildAuditHash, sha256 } from "@/lib/hash";
import { requireRole, SessionRole } from "@/lib/auth";
import {
  enforceRateLimit,
  parseJsonWithSizeLimit,
  sanitizeText,
  validateImageUpload,
} from "@/lib/security";

const INTENT_ROLES: Record<string, SessionRole[]> = {
  OFFICER_START_WORK: ["OFFICER"],
  OFFICER_RESOLVE: ["OFFICER"],
  CITIZEN_VERIFY: ["CITIZEN"],
  CITIZEN_REJECT: ["CITIZEN"],
  CONTRACTOR_REPAIR: ["CONTRACTOR"],
  CM_ESCALATE_JUDICIAL: ["CM_COMMAND"],
  CM_FLAG_DOUBLE_BILLING: ["CM_COMMAND"],
};

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const cleanId = sanitizeText(id, 64);
    if (!cleanId) return NextResponse.json({ error: "Invalid grievance ID." }, { status: 400 });

    const c = await prisma.complaint.findUnique({
      where: { id: cleanId },
      include: {
        officer: true,
        contractor: true,
        tender: true,
        events: { orderBy: { timestamp: "asc" } },
      },
    });

    if (!c) return NextResponse.json({ error: "Not found" }, { status: 404 });
    return NextResponse.json(c);
  } catch (error) {
    console.error("GET complaint by id error:", error);
    return NextResponse.json({ error: "Failed to fetch grievance." }, { status: 500 });
  }
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const limited = enforceRateLimit(req, "write", 30);
  if (limited) return limited;

  const parsed = await parseJsonWithSizeLimit<Record<string, unknown>>(req);
  if (!parsed.ok) return parsed.response;
  const body = parsed.data;

  const intent = sanitizeText(body.intent, 64);
  const allowedRoles = INTENT_ROLES[intent];
  if (!allowedRoles) {
    return NextResponse.json({ error: "Unknown or invalid action intent." }, { status: 400 });
  }

  const auth = requireRole(req, allowedRoles);
  if (!auth.ok) return auth.response;

  try {
    const { id } = await params;
    const cleanId = sanitizeText(id, 64);
    if (!cleanId) return NextResponse.json({ error: "Invalid grievance ID." }, { status: 400 });

    const existing = await prisma.complaint.findUnique({
      where: { id: cleanId },
      include: {
        officer: true,
        contractor: true,
        tender: true,
        events: { orderBy: { timestamp: "desc" }, take: 1 },
      },
    });
    if (!existing) return NextResponse.json({ error: "Complaint not found" }, { status: 404 });

    const prevHash = existing.events[0]?.currentHash || existing.timelineHash || sha256("genesis");
    const now = new Date();

    const cleanPerformedBy = sanitizeText(body.performedBy, 120);
    const cleanNotes = sanitizeText(body.notes, 1000);
    const cleanAfterWatermark = sanitizeText(body.afterWatermark, 200);
    const cleanRejectionReason = sanitizeText(body.rejectionReason, 1000);
    const cleanOfficerId = sanitizeText(body.officerId, 64);

    let updateData: Record<string, unknown> = {};
    let action = "";
    let performedBy = cleanPerformedBy || "System";
    let notes = cleanNotes;

    const assignOfficerIfMissing = async () => {
      if (existing.officerId) return;
      let targetOfficerId: string | null = cleanOfficerId || null;
      if (!targetOfficerId) {
        const deptOfficer =
          (await prisma.officer.findFirst({ where: { department: existing.category } })) ||
          (await prisma.officer.findFirst({ where: { department: "DISTRICT_ADMIN" } }));
        targetOfficerId = deptOfficer?.id ?? null;
      }
      if (targetOfficerId) {
        const validOfficer = await prisma.officer.findUnique({ where: { id: targetOfficerId } });
        if (validOfficer) {
          updateData.officerId = validOfficer.id;
          await prisma.officer.update({
            where: { id: validOfficer.id },
            data: { activeCases: { increment: 1 } },
          });
        }
      }
    };

    switch (intent) {
      case "OFFICER_START_WORK": {
        updateData = { status: "IN_PROGRESS" };
        await assignOfficerIfMissing();
        action = "WORK_STARTED_BY_OFFICER";
        performedBy = cleanPerformedBy || existing.officer?.name || "Field Officer";
        notes = cleanNotes || "Field team dispatched to location. Repair work initiated.";
        break;
      }

      case "OFFICER_RESOLVE": {
        const imgCheck = validateImageUpload(body.afterPhotoUrl, "image/jpeg");
        if (!imgCheck.ok) {
          return NextResponse.json(
            { error: "Live camera 'After' photo proof (JPEG/PNG/WebP, max 5MB) is required to close a grievance." },
            { status: imgCheck.status }
          );
        }
        updateData = {
          status: "RESOLVED_PENDING_VERIFICATION",
          afterPhotoUrl: imgCheck.dataUrl,
          afterWatermark: cleanAfterWatermark || `AFTER | ${now.toLocaleString("en-IN")}`,
          resolvedAt: now,
        };
        await assignOfficerIfMissing();
        action = "OFFICER_RESOLVED_WITH_PROOF";
        performedBy = cleanPerformedBy || existing.officer?.name || "Assigned Officer";
        notes =
          cleanNotes ||
          `Live GPS-watermarked 'After' photo submitted (${cleanAfterWatermark || "Verified"}). Pending citizen sign-off.`;
        break;
      }

      case "CITIZEN_VERIFY": {
        updateData = { status: "CITIZEN_VERIFIED", resolvedAt: existing.resolvedAt || now };
        action = "CITIZEN_VERIFIED_RESOLUTION";
        performedBy = "Citizen Complainant";
        notes = cleanNotes || "Citizen inspected 'After' photo on ground and approved resolution.";

        if (existing.officerId) {
          await prisma.officer.update({
            where: { id: existing.officerId },
            data: {
              activeCases: {
                decrement: existing.officer && existing.officer.activeCases > 0 ? 1 : 0,
              },
              totalResolved: { increment: 1 },
              resolutionScore: Math.min(99.9, (existing.officer?.resolutionScore ?? 85) + 0.5),
            },
          });
        }
        break;
      }

      case "CITIZEN_REJECT": {
        const reason = cleanRejectionReason || "Work quality unsatisfactory or incomplete on ground.";
        updateData = {
          status: "REOPENED_REJECTED",
          rejectionReason: reason,
          resolvedAt: null,
        };
        action = "CITIZEN_REJECTED_REOPENED";
        performedBy = "Citizen Complainant";
        notes = `Citizen REJECTED resolution: ${reason}. Officer SLA score penalized.`;

        if (existing.officerId && existing.officer) {
          await prisma.officer.update({
            where: { id: existing.officerId },
            data: {
              resolutionScore: Math.max(
                40,
                Number((existing.officer.resolutionScore - 1.5).toFixed(1))
              ),
            },
          });
        }
        break;
      }

      case "CONTRACTOR_REPAIR": {
        const imgCheck = validateImageUpload(body.afterPhotoUrl, "image/jpeg");
        if (!imgCheck.ok) {
          return NextResponse.json(
            { error: "Contractor must capture live 'After' repair photo (JPEG/PNG/WebP, max 5MB) to claim DLP compliance." },
            { status: imgCheck.status }
          );
        }
        updateData = {
          status: "RESOLVED_PENDING_VERIFICATION",
          afterPhotoUrl: imgCheck.dataUrl,
          afterWatermark: cleanAfterWatermark || `DLP-REPAIR | ${now.toLocaleString("en-IN")}`,
          resolvedAt: now,
        };
        action = "CONTRACTOR_DLP_FREE_REPAIR_SUBMITTED";
        performedBy = existing.contractor?.companyName || "DLP Contractor";
        notes = `₹0 Free-Repair completed under Tender ${existing.tender?.tenderId || "DLP"}. Pending citizen verification.`;
        break;
      }

      case "CM_ESCALATE_JUDICIAL": {
        updateData = { status: "JUDICIAL_RED_ZONE" };
        action = "CM_ESCALATED_TO_JUDICIAL_RED_ZONE";
        performedBy = "CM / PM Command Center";
        notes =
          cleanNotes ||
          "Escalated due to chronic delay. Auto-transferred to Judicial Red-Zone PIL Queue.";
        break;
      }

      case "CM_FLAG_DOUBLE_BILLING": {
        updateData = { isDoubleBilling: true, status: "ESCALATED_CM_COMMAND" };
        action = "DOUBLE_BILLING_FRAUD_FREEZE";
        performedBy = "CM Command Anti-Corruption Cell";
        notes =
          cleanNotes ||
          "Bill payment FROZEN. Overlapping tender billing detected inside active DLP warranty stretch.";
        break;
      }
    }

    const newHash = buildAuditHash(prevHash, now, action, performedBy, notes);
    updateData.timelineHash = newHash;

    const updated = await prisma.complaint.update({
      where: { id: cleanId },
      data: {
        ...updateData,
        events: {
          create: {
            timestamp: now,
            action,
            performedBy,
            notes,
            previousHash: prevHash,
            currentHash: newHash,
          },
        },
      },
      include: {
        officer: true,
        contractor: true,
        tender: true,
        events: { orderBy: { timestamp: "asc" } },
      },
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error("PATCH complaint error:", error);
    return NextResponse.json({ error: "Failed to update grievance." }, { status: 500 });
  }
}
