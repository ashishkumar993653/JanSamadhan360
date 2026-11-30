import { prisma } from "@/lib/prisma";
import CommandCenterClient from "./CommandCenterClient";
import { getComplaintsWithDetails } from "@/lib/portal-data";

export const dynamic = "force-dynamic";

export default async function CommandCenterPage() {
  const [complaints, blacklistedCount, totalDlpValue] = await Promise.all([
    getComplaintsWithDetails("asc"),
    prisma.contractor.count({ where: { isBlacklisted: true } }),
    prisma.tender.aggregate({
      where: { status: "DLP_ACTIVE" },
      _sum: { allocatedBudget: true },
    }),
  ]);

  return (
    <CommandCenterClient
      initialComplaints={complaints}
      blacklistedCount={blacklistedCount}
      activeDlpValue={totalDlpValue._sum.allocatedBudget || 0}
    />
  );
}
