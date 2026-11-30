// API route: GET /api/officers
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const officers = await prisma.officer.findMany({
      include: { _count: { select: { complaints: true } } },
      orderBy: { resolutionScore: "desc" },
    });
    return NextResponse.json(officers, {
      headers: {
        "Cache-Control": "public, s-maxage=15, stale-while-revalidate=30",
      },
    });
  } catch (error) {
    console.error("GET /api/officers error:", error);
    return NextResponse.json({ error: "Failed to fetch officers." }, { status: 500 });
  }
}
