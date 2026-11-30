import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { SESSION_COOKIE_NAME, verifySignedSessionToken } from "@/lib/auth";
import DeveloperPortalClient, { DeveloperOverviewData } from "./DeveloperPortalClient";

export const dynamic = "force-dynamic";

export default async function DeveloperPage() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const session = verifySignedSessionToken(token);

  if (!session || session.role !== "DEVELOPER") {
    redirect("/login");
  }

  const [complaints, users, officers, tenders, contractors, auditLogsCount] = await Promise.all([
    prisma.complaint.findMany({
      include: {
        officer: { select: { id: true, name: true } },
        contractor: { select: { id: true, companyName: true } },
        tender: { select: { id: true, tenderId: true } },
        _count: { select: { events: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.user.findMany({
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        department: true,
        ward: true,
        createdAt: true,
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.officer.findMany({ orderBy: { resolutionScore: "desc" } }),
    prisma.tender.findMany({
      include: { contractor: { select: { id: true, companyName: true } } },
      orderBy: { dlpExpiryDate: "asc" },
    }),
    prisma.contractor.findMany({ orderBy: { companyName: "asc" } }),
    prisma.complaintAuditLog.count(),
  ]);

  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  const geminiConfigured = Boolean(geminiKey && geminiKey !== "your_gemini_api_key_here");
  const sessionSecretConfigured = Boolean(
    process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16
  );

  interface DevComplaintRow {
    id: string;
    grievanceId: string;
    title: string;
    description: string;
    category: string;
    severity: string;
    status: string;
    address: string;
    wardNo: string | null;
    district: string;
    upvotesCount: number;
    isDoubleBilling: boolean;
    officerId: string | null;
    officer: { name: string } | null;
    contractor: { companyName: string } | null;
    tender: { tenderId: string } | null;
    _count: { events: number };
    createdAt: Date;
    slaDeadline: Date;
  }
  interface DevUserRow {
    id: string;
    name: string;
    email: string;
    phone: string | null;
    role: string;
    department: string | null;
    ward: string | null;
    createdAt: Date;
  }
  interface DevTenderRow {
    id: string;
    tenderId: string;
    workName: string;
    department: string;
    allocatedBudget: number;
    contractorId: string;
    contractor: { companyName: string };
    dlpYears: number;
    dlpExpiryDate: Date;
    status: string;
  }

  const initialData: DeveloperOverviewData = {
    complaints: (complaints as DevComplaintRow[]).map((c) => ({
      id: c.id,
      grievanceId: c.grievanceId,
      title: c.title,
      description: c.description,
      category: c.category,
      severity: c.severity,
      status: c.status,
      address: c.address,
      wardNo: c.wardNo,
      district: c.district,
      upvotesCount: c.upvotesCount,
      isDoubleBilling: c.isDoubleBilling,
      officerId: c.officerId,
      officerName: c.officer?.name ?? null,
      contractorName: c.contractor?.companyName ?? null,
      tenderRef: c.tender?.tenderId ?? null,
      eventsCount: c._count.events,
      createdAt: c.createdAt.toISOString(),
      slaDeadline: c.slaDeadline.toISOString(),
    })),
    users: (users as DevUserRow[]).map((u) => ({
      ...u,
      createdAt: u.createdAt.toISOString(),
    })),
    officers,
    tenders: (tenders as DevTenderRow[]).map((t) => ({
      id: t.id,
      tenderId: t.tenderId,
      workName: t.workName,
      department: t.department,
      allocatedBudget: t.allocatedBudget,
      contractorId: t.contractorId,
      contractorName: t.contractor.companyName,
      dlpYears: t.dlpYears,
      dlpExpiryDate: t.dlpExpiryDate.toISOString(),
      status: t.status,
    })),
    contractors,
    systemStatus: {
      geminiConfigured,
      geminiMode: geminiConfigured
        ? "Live Gemini REST API (Dynamic Flash Discovery)"
        : "Smart Keyword Demo Fallback (GEMINI_API_KEY not configured)",
      sessionSecretConfigured,
      nodeVersion: process.version,
      serverTime: new Date().toISOString(),
      dbCounts: {
        complaints: complaints.length,
        users: users.length,
        officers: officers.length,
        tenders: tenders.length,
        contractors: contractors.length,
        auditLogs: auditLogsCount,
      },
    },
  };

  return (
    <DeveloperPortalClient
      initialData={initialData}
      currentUserId={session.userId || ""}
      currentUserEmail={session.email || ""}
    />
  );
}
