// API route: GET /api/contractors
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const contractors = await prisma.contractor.findMany({
      include: {
        tenders: true,
        complaints: {
          select: {
            id: true,
            grievanceId: true,
            title: true,
            category: true,
            severity: true,
            status: true,
            district: true,
            createdAt: true,
            slaDeadline: true,
            resolvedAt: true,
            isDoubleBilling: true,
            tender: { select: { tenderId: true, workName: true } },
            officer: { select: { name: true, designation: true } },
          },
          orderBy: { createdAt: "desc" },
        },
      },
      orderBy: { performanceScore: "asc" },
    });
    return NextResponse.json(contractors, {
      headers: {
        "Cache-Control": "public, s-maxage=15, stale-while-revalidate=30",
      },
    });
  } catch (error) {
    console.error("GET /api/contractors error:", error);
    return NextResponse.json({ error: "Failed to fetch contractors." }, { status: 500 });
  }
}
