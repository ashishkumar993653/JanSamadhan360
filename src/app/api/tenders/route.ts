// API route: GET /api/tenders
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const tenders = await prisma.tender.findMany({
      include: {
        contractor: {
          select: { companyName: true, ownerName: true, isBlacklisted: true, blacklistReason: true },
        },
      },
      orderBy: { dlpExpiryDate: "asc" },
    });

    return NextResponse.json(
      tenders.map((t) => ({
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
      {
        headers: {
          "Cache-Control": "public, s-maxage=15, stale-while-revalidate=30",
        },
      }
    );
  } catch (error) {
    console.error("GET /api/tenders error:", error);
    return NextResponse.json({ error: "Failed to fetch tenders." }, { status: 500 });
  }
}
