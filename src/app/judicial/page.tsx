import { prisma } from "@/lib/prisma";
import { verifyAuditChain } from "@/lib/hash";
import JudicialPortalClient from "./JudicialPortalClient";
import { ComplaintDetail } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function JudicialPage() {
  const raw = await prisma.complaint.findMany({
    include: {
      officer: true,
      contractor: true,
      tender: true,
      events: { orderBy: { timestamp: "asc" } },
    },
    orderBy: { createdAt: "asc" },
  });

  // Server-side SHA-256 cryptographic chain verification across every audit trail
  const complaints: ComplaintDetail[] = raw.map((c) => {
    const verification = verifyAuditChain(c.events, c.timelineHash);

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
      officerMobile: c.officer?.mobile ?? null,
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
      events: c.events.map((e) => ({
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

  return <JudicialPortalClient initialComplaints={complaints} />;
}
