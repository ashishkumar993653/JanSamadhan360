import { prisma } from "@/lib/prisma";
import ContractorPortalClient from "./ContractorPortalClient";
import { ContractorDetail } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function ContractorPage() {
  const raw = await prisma.contractor.findMany({
    include: {
      tenders: { orderBy: { dlpExpiryDate: "asc" } },
      complaints: {
        include: { tender: true, officer: true },
        orderBy: { createdAt: "desc" },
      },
    },
    orderBy: { isBlacklisted: "asc" },
  });

  const contractors: ContractorDetail[] = raw.map((con) => ({
    id: con.id,
    companyName: con.companyName,
    registrationNo: con.registrationNo,
    ownerName: con.ownerName,
    contactPhone: con.contactPhone,
    performanceScore: con.performanceScore,
    isBlacklisted: con.isBlacklisted,
    blacklistReason: con.blacklistReason,
    tenders: con.tenders.map((t) => ({
      id: t.id,
      tenderId: t.tenderId,
      workName: t.workName,
      department: t.department,
      allocatedBudget: t.allocatedBudget,
      contractorName: con.companyName,
      ownerName: con.ownerName,
      isBlacklisted: con.isBlacklisted,
      startDate: t.startDate.toISOString(),
      completionDate: t.completionDate.toISOString(),
      dlpYears: t.dlpYears,
      dlpExpiryDate: t.dlpExpiryDate.toISOString(),
      status: t.status,
      latitude: t.latitude,
      longitude: t.longitude,
    })),
    complaints: con.complaints.map((c) => ({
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
      officerName: c.officer?.name ?? null,
      contractorName: con.companyName,
      tenderRef: c.tender?.tenderId ?? null,
      isDoubleBilling: c.isDoubleBilling,
      beforePhotoUrl: c.beforePhotoUrl,
      beforeWatermark: c.beforeWatermark,
      afterPhotoUrl: c.afterPhotoUrl,
      afterWatermark: c.afterWatermark,
      timelineHash: c.timelineHash,
    })),
  }));

  return <ContractorPortalClient initialContractors={contractors} />;
}
