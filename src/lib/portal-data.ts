// Shared typed Prisma queries & serializers for server portal pages
import { prisma } from "@/lib/prisma";
import type { ComplaintSummary } from "@/lib/types";

export interface PublicOfficerSummary {
  id: string;
  name: string;
  designation: string;
  district: string;
  department: string;
  mobile: string;
  email: string;
  resolutionScore: number;
  avgSlaDays: number;
  activeCases: number;
  totalResolved: number;
}

export interface PublicTenderSummary {
  id: string;
  tenderId: string;
  workName: string;
  department: string;
  allocatedBudget: number;
  contractorName: string;
  ownerName: string;
  isBlacklisted: boolean;
  startDate: string;
  completionDate: string;
  dlpYears: number;
  dlpExpiryDate: string;
  status: string;
  latitude: number;
  longitude: number;
}

/**
 * Fetches public portal complaints, officers, and tenders in parallel using explicit
 * Prisma field selection so heavy base64 evidence payloads are not over-fetched.
 */
export async function getPublicPortalData(): Promise<{
  complaints: ComplaintSummary[];
  officers: PublicOfficerSummary[];
  tenders: PublicTenderSummary[];
}> {
  const [rawComplaints, rawOfficers, rawTenders] = await Promise.all([
    prisma.complaint.findMany({
      select: {
        id: true,
        grievanceId: true,
        title: true,
        category: true,
        severity: true,
        status: true,
        latitude: true,
        longitude: true,
        address: true,
        district: true,
        wardNo: true,
        upvotesCount: true,
        createdAt: true,
        slaDeadline: true,
        resolvedAt: true,
        isDoubleBilling: true,
        beforeWatermark: true,
        officer: { select: { name: true } },
        contractor: { select: { companyName: true } },
        tender: { select: { tenderId: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.officer.findMany({
      select: {
        id: true,
        name: true,
        designation: true,
        district: true,
        department: true,
        mobile: true,
        email: true,
        resolutionScore: true,
        avgSlaDays: true,
        activeCases: true,
        totalResolved: true,
      },
      orderBy: { resolutionScore: "desc" },
    }),
    prisma.tender.findMany({
      select: {
        id: true,
        tenderId: true,
        workName: true,
        department: true,
        allocatedBudget: true,
        startDate: true,
        completionDate: true,
        dlpYears: true,
        dlpExpiryDate: true,
        status: true,
        latitude: true,
        longitude: true,
        contractor: {
          select: { companyName: true, ownerName: true, isBlacklisted: true },
        },
      },
      orderBy: { dlpExpiryDate: "asc" },
    }),
  ]);

  return {
    complaints: rawComplaints.map((c) => ({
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
    })),
    officers: rawOfficers,
    tenders: rawTenders.map((t) => ({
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
    })),
  };
}
