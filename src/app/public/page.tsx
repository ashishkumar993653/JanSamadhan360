// Public Portal server page — fetches data server-side then renders client components
import { prisma } from "@/lib/prisma";
import PublicPortalClient from "./PublicPortalClient";

export const dynamic = "force-dynamic";

export default async function PublicPortalPage() {
  const [rawComplaints, rawOfficers, rawTenders] = await Promise.all([
    prisma.complaint.findMany({
      include: {
        officer: { select: { name: true } },
        contractor: { select: { companyName: true } },
        tender: { select: { tenderId: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.officer.findMany({ orderBy: { resolutionScore: "desc" } }),
    prisma.tender.findMany({
      include: {
        contractor: { select: { companyName: true, ownerName: true, isBlacklisted: true } },
      },
      orderBy: { dlpExpiryDate: "asc" },
    }),
  ]);

  // Serialize for client
  const complaints = rawComplaints.map((c) => ({
    id: c.id,
    grievanceId: c.grievanceId,
    title: c.title,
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
  }));

  const officers = rawOfficers.map((o) => ({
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

  const tenders = rawTenders.map((t) => ({
    id: t.id,
    tenderId: t.tenderId,
    workName: t.workName,
    department: t.department,
    allocatedBudget: t.allocatedBudget,
    contractorName: t.contractor.companyName,
    ownerName: t.contractor.ownerName,
    isBlacklisted: t.contractor.isBlacklisted,
    startDate: t.startDate.toISOString(),
    completionDate: t.completionDate.toISOString(),
    dlpYears: t.dlpYears,
    dlpExpiryDate: t.dlpExpiryDate.toISOString(),
    status: t.status,
    latitude: t.latitude,
    longitude: t.longitude,
  }));

  return <PublicPortalClient complaints={complaints} officers={officers} tenders={tenders} />;
}
