import { prisma } from "@/lib/prisma";
import CommandCenterClient from "./CommandCenterClient";
import { ComplaintDetail } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function CommandCenterPage() {
  const [rawComplaints, blacklistedCount, totalDlpValue] = await Promise.all([
    prisma.complaint.findMany({
      include: {
        officer: true,
        contractor: true,
        tender: true,
        events: { orderBy: { timestamp: "asc" } },
      },
      orderBy: { createdAt: "asc" },
    }),
    prisma.contractor.count({ where: { isBlacklisted: true } }),
    prisma.tender.aggregate({
      where: { status: "DLP_ACTIVE" },
      _sum: { allocatedBudget: true },
    }),
  ]);

  const complaints: ComplaintDetail[] = rawComplaints.map((c) => ({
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
    contractorId: c.contractorId,
    contractorName: c.contractor?.companyName ?? null,
    contractorBlacklisted: c.contractor?.isBlacklisted ?? false,
    tenderId: c.tenderId,
    tenderRef: c.tender?.tenderId ?? null,
    tenderBudget: c.tender?.allocatedBudget ?? null,
    isDoubleBilling: c.isDoubleBilling,
    beforePhotoUrl: c.beforePhotoUrl,
    beforeWatermark: c.beforeWatermark,
    timelineHash: c.timelineHash,
    events: c.events.map((e) => ({
      id: e.id,
      timestamp: e.timestamp.toISOString(),
      action: e.action,
      performedBy: e.performedBy,
      notes: e.notes,
      previousHash: e.previousHash,
      currentHash: e.currentHash,
    })),
  }));

  return (
    <CommandCenterClient
      initialComplaints={complaints}
      blacklistedCount={blacklistedCount}
      activeDlpValue={totalDlpValue._sum.allocatedBudget || 0}
    />
  );
}
