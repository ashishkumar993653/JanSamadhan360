// API route: GET /api/judicial — Read-only judicial case feed with server-side SHA-256 chain verification
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyAuditChain } from "@/lib/hash";

function methodNotAllowed() {
  return NextResponse.json(
    { error: "Method Not Allowed: Judicial Portal API is strictly read-only." },
    { status: 405, headers: { Allow: "GET" } }
  );
}

export async function POST() {
  return methodNotAllowed();
}
export async function PUT() {
  return methodNotAllowed();
}
export async function PATCH() {
  return methodNotAllowed();
}
export async function DELETE() {
  return methodNotAllowed();
}

export async function GET() {
  try {
    const raw = await prisma.complaint.findMany({
      include: {
        officer: true,
        contractor: true,
        tender: true,
        events: { orderBy: { timestamp: "asc" } },
      },
      orderBy: { createdAt: "asc" },
    });

    let verifiedCases = 0;
    let tamperedCases = 0;

    interface JudicialRawEvent {
      id: string;
      timestamp: Date;
      action: string;
      performedBy: string;
      notes: string | null;
      previousHash: string;
      currentHash: string;
    }

    interface JudicialRawComplaint {
      id: string;
      grievanceId: string;
      title: string;
      description: string;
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
      officerId: string | null;
      officer: { name: string; designation: string; resolutionScore: number } | null;
      contractorId: string | null;
      contractor: { companyName: string; ownerName: string; isBlacklisted: boolean } | null;
      tenderId: string | null;
      tender: { tenderId: string; workName: string; allocatedBudget: number; dlpExpiryDate: Date } | null;
      isDoubleBilling: boolean;
      beforePhotoUrl: string;
      beforeWatermark: string;
      afterPhotoUrl: string | null;
      afterWatermark: string | null;
      timelineHash: string;
      events: JudicialRawEvent[];
    }

    const cases = (raw as JudicialRawComplaint[]).map((c: JudicialRawComplaint) => {
      const verification = verifyAuditChain(c.events, c.timelineHash);
      if (verification.verified) verifiedCases++;
      else tamperedCases++;

      return {
        id: c.id,
        grievanceId: c.grievanceId,
        title: c.title,
        description: c.description,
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
        officerId: c.officerId,
        officerName: c.officer?.name ?? null,
        officerDesignation: c.officer?.designation ?? null,
        officerScore: c.officer?.resolutionScore ?? null,
        contractorId: c.contractorId,
        contractorName: c.contractor?.companyName ?? null,
        contractorOwner: c.contractor?.ownerName ?? null,
        contractorBlacklisted: c.contractor?.isBlacklisted ?? false,
        tenderId: c.tenderId,
        tenderRef: c.tender?.tenderId ?? null,
        tenderWorkName: c.tender?.workName ?? null,
        tenderBudget: c.tender?.allocatedBudget ?? null,
        tenderDlpExpiry: c.tender?.dlpExpiryDate.toISOString() ?? null,
        isDoubleBilling: c.isDoubleBilling,
        beforePhotoUrl: c.beforePhotoUrl,
        beforeWatermark: c.beforeWatermark,
        afterPhotoUrl: c.afterPhotoUrl,
        afterWatermark: c.afterWatermark,
        timelineHash: c.timelineHash,
        serverChainVerified: verification.verified,
        verifiedBlocksCount: verification.checkedBlocks,
        chainVerificationReason: verification.reason,
        events: c.events.map((e: JudicialRawEvent) => ({
          id: e.id,
          timestamp: e.timestamp.toISOString(),
          action: e.action,
          performedBy: e.performedBy,
          notes: e.notes,
          previousHash: e.previousHash,
          currentHash: e.currentHash,
        })),
      };
    });

    return NextResponse.json({
      verifiedAt: new Date().toISOString(),
      allChainsValid: tamperedCases === 0 && cases.length > 0,
      verificationSummary: {
        totalCases: cases.length,
        verifiedCases,
        tamperedCases,
      },
      cases,
    });
  } catch (error) {
    console.error("GET /api/judicial error:", error);
    return NextResponse.json(
      { error: "Failed to verify judicial records." },
      { status: 500 }
    );
  }
}
