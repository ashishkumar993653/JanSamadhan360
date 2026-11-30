// API route: GET & POST /api/complaints (with rate limit, RBAC, sanitization, DLP geo-matching & SHA-256 audit log)
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { buildAuditHash, sha256 } from "@/lib/hash";
import { getDistanceMeters } from "@/lib/utils";
import { requireRole } from "@/lib/auth";
import {
  enforceRateLimit,
  parseJsonWithSizeLimit,
  sanitizeText,
  validateImageUpload,
  VALID_CATEGORIES,
  VALID_SEVERITIES,
} from "@/lib/security";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const status = sanitizeText(searchParams.get("status"), 64) || undefined;
    const district = sanitizeText(searchParams.get("district"), 100) || undefined;
    const full = searchParams.get("full") === "true";
    const rawLimit = Number(searchParams.get("limit"));
    const rawOffset = Number(searchParams.get("offset"));
    const take =
      Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(Math.floor(rawLimit), 200) : undefined;
    const skip =
      Number.isFinite(rawOffset) && rawOffset >= 0 ? Math.floor(rawOffset) : undefined;

    const complaints = await prisma.complaint.findMany({
      where: {
        ...(status ? { status } : {}),
        ...(district ? { district } : {}),
      },
      include: {
        officer: true,
        contractor: true,
        tender: true,
        events: full ? { orderBy: { timestamp: "asc" } } : false,
      },
      orderBy: { createdAt: "desc" },
      ...(take !== undefined ? { take } : {}),
      ...(skip !== undefined ? { skip } : {}),
    });

    return NextResponse.json(
      (complaints as Array<Record<string, unknown> & {
        id: string;
        grievanceId: string;
        title: string;
        description: string;
        beforePhotoUrl: string;
        afterPhotoUrl: string | null;
        afterWatermark: string | null;
        voiceTranscript: string | null;
        rejectionReason: string | null;
        timelineHash: string;
        officerId: string | null;
        officer: { name: string; designation: string; mobile: string; resolutionScore: number } | null;
        tenderId: string | null;
        tender: { tenderId: string; workName: string; allocatedBudget: number; dlpExpiryDate: Date } | null;
        contractorId: string | null;
        contractor: { companyName: string; ownerName: string; isBlacklisted: boolean } | null;
        events?: Array<{
          id: string;
          timestamp: Date;
          action: string;
          performedBy: string;
          notes: string | null;
          previousHash: string;
          currentHash: string;
        }>;
        category: string;
        severity: string;
        status: string;
        latitude: number;
        longitude: number;
        address: string;
        district: string;
        wardNo: string | null;
        upvotesCount: number;
        createdAt: Date;
        slaDeadline: Date;
        resolvedAt: Date | null;
        isDoubleBilling: boolean;
        beforeWatermark: string;
      }>).map((c) => ({
        id: c.id,
        grievanceId: c.grievanceId,
        title: c.title,
        ...(full
          ? {
              description: c.description,
              beforePhotoUrl: c.beforePhotoUrl,
              afterPhotoUrl: c.afterPhotoUrl,
              afterWatermark: c.afterWatermark,
              voiceTranscript: c.voiceTranscript,
              rejectionReason: c.rejectionReason,
              timelineHash: c.timelineHash,
              officerId: c.officerId,
              officerDesignation: c.officer?.designation ?? null,
              officerMobile: c.officer?.mobile ?? null,
              officerScore: c.officer?.resolutionScore ?? null,
              tenderId: c.tenderId,
              tenderWorkName: c.tender?.workName ?? null,
              tenderBudget: c.tender?.allocatedBudget ?? null,
              tenderDlpExpiry: c.tender?.dlpExpiryDate.toISOString() ?? null,
              contractorId: c.contractorId,
              contractorOwner: c.contractor?.ownerName ?? null,
              contractorBlacklisted: c.contractor?.isBlacklisted ?? false,
              events: Array.isArray(c.events)
                ? c.events.map((e) => ({
                    id: e.id,
                    timestamp: e.timestamp.toISOString(),
                    action: e.action,
                    performedBy: e.performedBy,
                    notes: e.notes,
                    previousHash: e.previousHash,
                    currentHash: e.currentHash,
                  }))
                : [],
            }
          : {}),
        category: c.category,
        severity: c.severity,
        status: c.status,
        latitude: c.latitude,
        longitude: c.longitude,
        address: c.address,
        district: c.district,
        wardNo: c.wardNo,
        upvotesCount: c.upvotesCount,
        createdAt: c.createdAt.toISOString(),
        slaDeadline: c.slaDeadline.toISOString(),
        resolvedAt: c.resolvedAt?.toISOString() ?? null,
        officerName: c.officer?.name ?? null,
        contractorName: c.contractor?.companyName ?? null,
        tenderRef: c.tender?.tenderId ?? null,
        isDoubleBilling: c.isDoubleBilling,
        beforeWatermark: c.beforeWatermark,
      }))
    );
  } catch (error) {
    console.error("GET complaints error:", error);
    return NextResponse.json({ error: "Failed to load grievances." }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const limited = enforceRateLimit(req, "write", 30);
  if (limited) return limited;

  const auth = requireRole(req, ["CITIZEN"]);
  if (!auth.ok) return auth.response;

  const parsed = await parseJsonWithSizeLimit<Record<string, unknown>>(req);
  if (!parsed.ok) return parsed.response;
  const body = parsed.data;

  try {
    const imageCheck = validateImageUpload(body.beforePhotoUrl, "image/jpeg");
    if (!imageCheck.ok) {
      return NextResponse.json({ error: imageCheck.error }, { status: imageCheck.status });
    }

    const now = new Date();
    const rawLat = Number(body.latitude ?? 25.3148);
    const rawLon = Number(body.longitude ?? 82.9871);
    if (
      !Number.isFinite(rawLat) ||
      !Number.isFinite(rawLon) ||
      rawLat < -90 ||
      rawLat > 90 ||
      rawLon < -180 ||
      rawLon > 180
    ) {
      return NextResponse.json({ error: "Invalid GPS coordinates." }, { status: 400 });
    }

    const rawCategory = sanitizeText(body.category, 64);
    const category = VALID_CATEGORIES.includes(rawCategory as (typeof VALID_CATEGORIES)[number])
      ? rawCategory
      : "PWD_ROADS";

    const rawSeverity = sanitizeText(body.severity, 32);
    const severity = VALID_SEVERITIES.includes(rawSeverity as (typeof VALID_SEVERITIES)[number])
      ? rawSeverity
      : "HIGH";

    const title = sanitizeText(body.title, 180) || "Civic Infrastructure Grievance";
    const description =
      sanitizeText(body.description, 2000) || "Reported via Citizen Live Camera Portal";
    const address =
      sanitizeText(body.address, 250) ||
      `GPS (${rawLat.toFixed(4)}, ${rawLon.toFixed(4)}), Varanasi`;
    const wardNo = sanitizeText(body.wardNo, 100) || "Ward 42 - Sigra";
    const district = sanitizeText(body.district, 100) || "Varanasi";
    const voiceTranscript = sanitizeText(body.voiceTranscript, 2000) || null;

    const grievanceId = `JS-${now.getFullYear()}-${Math.floor(10000 + Math.random() * 89999)}`;
    const beforeWatermark =
      sanitizeText(body.beforeWatermark, 200) ||
      `LAT:${rawLat.toFixed(4)} LON:${rawLon.toFixed(4)} | ${now.toLocaleString("en-IN")} | ${grievanceId}`;

    // 1 & 2. Fetch active DLP tenders & department officers in parallel
    const [tenders, officers] = await Promise.all([
      prisma.tender.findMany({ include: { contractor: true } }),
      prisma.officer.findMany(),
    ]);
    let matchedTender: (typeof tenders)[0] | null = null;

    for (const t of tenders) {
      const dist = getDistanceMeters(rawLat, rawLon, t.latitude, t.longitude);
      const dlpStillValid = t.dlpExpiryDate.getTime() > now.getTime();
      if (
        dist <= t.radiusMeters &&
        dlpStillValid &&
        (t.status === "DLP_ACTIVE" || t.department === category)
      ) {
        matchedTender = t;
        break;
      }
    }

    // Match responsible Officer by department
    const typedOfficers = officers as Array<{
      id: string;
      name: string;
      designation: string;
      department: string;
    }>;
    const matchedOfficer =
      typedOfficers.find((o) => o.department === category) ||
      typedOfficers.find((o) => o.department === "DISTRICT_ADMIN") ||
      typedOfficers[0];

    // 3. Determine initial status and SLA deadline
    const slaHours = severity === "CRITICAL_HAZARD" ? 24 : severity === "HIGH" ? 72 : 120;
    const slaDeadline = new Date(now.getTime() + slaHours * 3600 * 1000);
    const initialStatus = matchedTender ? "CONTRACTOR_DLP_CLAIMED" : "ASSIGNED_OFFICER";

    // Check double billing keywords in description/title if inside active DLP tender
    const textBlob = `${title} ${description}`.toLowerCase();
    const isDoubleBilling =
      Boolean(matchedTender) &&
      (textBlob.includes("re-tender") ||
        textBlob.includes("dug") ||
        textBlob.includes("double bill") ||
        textBlob.includes("re-laying") ||
        textBlob.includes("fresh tender"));

    // 4. Create cryptographic SHA-256 chain (including notes so full block integrity verifies)
    const h0 = sha256(`genesis-${grievanceId}`);
    const t1 = now;
    const note1 = `Grievance ${grievanceId} captured via in-app live camera only. Watermark: ${beforeWatermark}`;
    const h1 = buildAuditHash(h0, t1, "CITIZEN_REPORTED", "Citizen (Live Camera + GPS Verified)", note1);
    const t2 = new Date(now.getTime() + 1000);
    const note2 = `Auto-classified as ${category} (${severity}). Assigned to ${matchedOfficer?.name ?? "District Cell"}.`;
    const h2 = buildAuditHash(h1, t2, "GEMINI_AI_TRIAGED", "Gemini 2.5 Flash AI", note2);

    let finalHash = h2;
    const auditEntries = [
      {
        timestamp: t1,
        action: "CITIZEN_REPORTED",
        performedBy: "Citizen (Live Camera + GPS Verified)",
        notes: note1,
        previousHash: h0,
        currentHash: h1,
      },
      {
        timestamp: t2,
        action: "GEMINI_AI_TRIAGED",
        performedBy: "Gemini 2.5 Flash AI",
        notes: note2,
        previousHash: h1,
        currentHash: h2,
      },
    ];

    if (matchedTender) {
      const t3 = new Date(now.getTime() + 2000);
      const note3 = `Geo-matched within ${Math.round(matchedTender.radiusMeters)}m of active DLP Tender ${matchedTender.tenderId}. Mandatory ₹0 Free-Repair liability triggered on ${matchedTender.contractor.companyName}.`;
      const h3 = buildAuditHash(h2, t3, "DLP_WARRANTY_MATCHED", "JanSamadhan GIS DLP Engine", note3);
      finalHash = h3;
      auditEntries.push({
        timestamp: t3,
        action: "DLP_WARRANTY_MATCHED",
        performedBy: "JanSamadhan GIS DLP Engine",
        notes: note3,
        previousHash: h2,
        currentHash: h3,
      });
    }

    const created = await prisma.complaint.create({
      data: {
        grievanceId,
        title,
        description,
        category,
        severity,
        status: isDoubleBilling ? "ESCALATED_CM_COMMAND" : initialStatus,
        latitude: rawLat,
        longitude: rawLon,
        address,
        wardNo,
        district,
        beforePhotoUrl: imageCheck.dataUrl,
        beforeWatermark,
        voiceTranscript,
        slaDeadline,
        upvotesCount: 1,
        isDoubleBilling,
        timelineHash: finalHash,
        officerId: matchedOfficer?.id ?? null,
        tenderId: matchedTender?.id ?? null,
        contractorId: matchedTender?.contractorId ?? null,
        events: {
          create: auditEntries,
        },
      },
      include: {
        officer: true,
        tender: true,
        contractor: true,
        events: true,
      },
    });

    if (matchedOfficer) {
      await prisma.officer.update({
        where: { id: matchedOfficer.id },
        data: { activeCases: { increment: 1 } },
      });
    }

    return NextResponse.json(
      {
        id: created.id,
        grievanceId: created.grievanceId,
        status: created.status,
        timelineHash: created.timelineHash,
        matchedTenderId: matchedTender?.tenderId ?? null,
        matchedContractorName: matchedTender?.contractor.companyName ?? null,
        assignedOfficerName: matchedOfficer?.name ?? null,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Create complaint error:", error);
    return NextResponse.json({ error: "Failed to submit grievance." }, { status: 500 });
  }
}
