// API route: GET /api/contractors
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const contractors = await prisma.contractor.findMany({
      include: {
        tenders: true,
        complaints: {
          include: { tender: true, officer: true },
          orderBy: { createdAt: "desc" },
        },
      },
      orderBy: { performanceScore: "asc" },
    });
    return NextResponse.json(contractors);
  } catch (error) {
    console.error("GET /api/contractors error:", error);
    return NextResponse.json({ error: "Failed to fetch contractors." }, { status: 500 });
  }
}
