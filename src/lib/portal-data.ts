// Shared typed Prisma queries & serializers for server portal pages and API routes
import { prisma } from "@/lib/prisma";
import { verifyAuditChain } from "@/lib/hash";
import type {
  AuditLogEntry,
  ComplaintDetail,
  ComplaintSummary,
  ContractorDetail,
  OfficerSummary,
  TenderSummary,
} from "@/lib/types";

export type PublicOfficerSummary = OfficerSummary;
export type PublicTenderSummary = TenderSummary;

interface RawAuditEvent {
  id: string;
  timestamp: Date;
  action: string;
  performedBy: string;
  notes: string | null;
  previousHash: string;
  currentHash: string;
}

interface RawComplaintRelations {
  officer?: {
    name: string;
    designation?: string;
    mobile?: string;
    resolutionScore?: number;
  } | null;
  contractor?: {
    companyName: string;
    ownerName?: string;
    isBlacklisted?: boolean;
  } | null;
  tender?: {
    tenderId: string;
    workName?: string;
    allocatedBudget?: number;
    dlpExpiryDate?: Date;
  } | null;
  events?: RawAuditEvent[];
}

export interface RawComplaintRow extends RawComplaintRelations {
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
  contractorId: string | null;
  tenderId: string | null;
  isDoubleBilling: boolean;
  beforePhotoUrl: string;
  beforeWatermark: string;
  afterPhotoUrl: string | null;
  afterWatermark: string | null;
  voiceTranscript: string | null;
  rejectionReason: string | null;
  timelineHash: string;
}

interface RawTenderRow {
  id: string;
  tenderId: string;
  workName: string;
  department: string;
  allocatedBudget: number;
  contractorId: string;
  startDate: Date;
  completionDate: Date;
  dlpYears: number;
  dlpExpiryDate: Date;
  status: string;
  latitude: number;
  longitude: number;
  contractor: {
    companyName: string;
    ownerName: string;
    isBlacklisted: boolean;
  };
}

interface RawPublicComplaintRow {
  id: string;
  grievanceId: string;
  title: string;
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
  officer: { name: string } | null;
  contractor: { companyName: string } | null;
  tender: { tenderId: string } | null;
}

export function serializeAuditEvents(events: RawAuditEvent[]): AuditLogEntry[] {
  return events.map((e: RawAuditEvent) => ({
    id: e.id,
    timestamp: e.timestamp.toISOString(),
    action: e.action,
    performedBy: e.performedBy,
    notes: e.notes,
    previousHash: e.previousHash,
    currentHash: e.currentHash,
  }));
}

export function serializeComplaintDetail(
  c: RawComplaintRow,
  options?: { verifyChain?: boolean }
): ComplaintDetail {
  const verification =
    options?.verifyChain && Array.isArray(c.events)
      ? verifyAuditChain(c.events, c.timelineHash)
      : null;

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
    tenderDlpExpiry: c.tender?.dlpExpiryDate?.toISOString() ?? null,
    isDoubleBilling: c.isDoubleBilling,
    beforePhotoUrl: c.beforePhotoUrl,
    beforeWatermark: c.beforeWatermark,
    afterPhotoUrl: c.afterPhotoUrl,
    afterWatermark: c.afterWatermark,
    voiceTranscript: c.voiceTranscript,
    rejectionReason: c.rejectionReason,
    timelineHash: c.timelineHash,
    ...(verification
      ? {
          serverChainVerified: verification.verified,
          verifiedBlocksCount: verification.checkedBlocks,
          chainVerificationReason: verification.reason,
        }
      : {}),
    ...(Array.isArray(c.events) ? { events: serializeAuditEvents(c.events) } : {}),
  };
}

/**
 * Fetches public portal complaints, officers, and tenders in parallel using explicit
 * Prisma field selection so heavy base64 evidence payloads are not over-fetched.
 */
export async function getPublicPortalData(): Promise<{
  complaints: ComplaintSummary[];
  officers: OfficerSummary[];
  tenders: TenderSummary[];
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
        contractorId: true,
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
    complaints: (rawComplaints as RawPublicComplaintRow[]).map((c: RawPublicComplaintRow) => ({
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
    officers: rawOfficers as OfficerSummary[],
    tenders: (rawTenders as RawTenderRow[]).map((t: RawTenderRow) => ({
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

export async function getComplaintsWithDetails(
  orderDirection: "asc" | "desc" = "desc",
  options?: { verifyChain?: boolean }
): Promise<ComplaintDetail[]> {
  const raw = (await prisma.complaint.findMany({
    include: {
      officer: true,
      contractor: true,
      tender: true,
      events: { orderBy: { timestamp: "asc" } },
    },
    orderBy: { createdAt: orderDirection },
  })) as RawComplaintRow[];

  return raw.map((c: RawComplaintRow) => serializeComplaintDetail(c, options));
}

export async function getOfficerPortalData(): Promise<{
  officers: OfficerSummary[];
  complaints: ComplaintDetail[];
}> {
  const [rawOfficers, rawComplaints] = await Promise.all([
    prisma.officer.findMany({ orderBy: { resolutionScore: "desc" } }),
    prisma.complaint.findMany({
      include: { officer: true, contractor: true, tender: true },
      orderBy: { slaDeadline: "asc" },
    }),
  ]);

  return {
    officers: rawOfficers as OfficerSummary[],
    complaints: (rawComplaints as RawComplaintRow[]).map((c: RawComplaintRow) =>
      serializeComplaintDetail(c)
    ),
  };
}

export async function getContractorPortalData(): Promise<ContractorDetail[]> {
  interface RawContractorWithRelations {
    id: string;
    companyName: string;
    registrationNo: string;
    ownerName: string;
    contactPhone: string;
    performanceScore: number;
    isBlacklisted: boolean;
    blacklistReason: string | null;
    tenders: Omit<RawTenderRow, "contractor">[];
    complaints: RawComplaintRow[];
  }

  const raw = (await prisma.contractor.findMany({
    include: {
      tenders: { orderBy: { dlpExpiryDate: "asc" } },
      complaints: {
        include: { tender: true, officer: true },
        orderBy: { createdAt: "desc" },
      },
    },
    orderBy: { isBlacklisted: "asc" },
  })) as RawContractorWithRelations[];

  return raw.map((con: RawContractorWithRelations) => ({
    id: con.id,
    companyName: con.companyName,
    registrationNo: con.registrationNo,
    ownerName: con.ownerName,
    contactPhone: con.contactPhone,
    performanceScore: con.performanceScore,
    isBlacklisted: con.isBlacklisted,
    blacklistReason: con.blacklistReason,
    tenders: con.tenders.map((t: Omit<RawTenderRow, "contractor">) => ({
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
    complaints: con.complaints.map((c: RawComplaintRow) => serializeComplaintDetail(c)),
  }));
}
