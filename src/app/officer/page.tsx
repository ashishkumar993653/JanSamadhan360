import { prisma } from "@/lib/prisma";
import OfficerPortalClient from "./OfficerPortalClient";
import { ComplaintDetail, OfficerSummary } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function OfficerPage() {
  const [rawOfficers, rawComplaints] = await Promise.all([
    prisma.officer.findMany({ orderBy: { resolutionScore: "desc" } }),
    prisma.complaint.findMany({
      include: { officer: true, contractor: true, tender: true },
      orderBy: { slaDeadline: "asc" },
    }),
  ]);

  const officers: OfficerSummary[] = rawOfficers.map((o) => ({
    id: o.id,
    name: o.name,
    designation: o.designation,
    district: o.district,
    department: o.department,
    mobile: o.mobile,
    email: o.email,
    resolutionScore: o.resolutionScore,
    avgSlaDays: o.avgSlaDays,
    activeCases: o.activeCases,
    totalResolved: o.totalResolved,
  }));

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
    contractorName: c.contractor?.companyName ?? null,
    tenderRef: c.tender?.tenderId ?? null,
    isDoubleBilling: c.isDoubleBilling,
    beforePhotoUrl: c.beforePhotoUrl,
    beforeWatermark: c.beforeWatermark,
    afterPhotoUrl: c.afterPhotoUrl,
    afterWatermark: c.afterWatermark,
    rejectionReason: c.rejectionReason,
    timelineHash: c.timelineHash,
  }));

  return <OfficerPortalClient initialOfficers={officers} initialComplaints={complaints} />;
}
