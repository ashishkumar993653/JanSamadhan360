// API route: POST /api/developer/reset-demo — DEVELOPER only
import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { enforceRateLimit } from "@/lib/security";
import { resetDemoDatabase } from "@/lib/demoReset";

export async function POST(req: Request) {
  const limited = enforceRateLimit(req, "dev", 10);
  if (limited) return limited;

  const auth = requireRole(req, ["DEVELOPER"]);
  if (!auth.ok) return auth.response;

  try {
    const summary = await resetDemoDatabase();
    return NextResponse.json({ ok: true, summary });
  } catch (error) {
    console.error("POST /api/developer/reset-demo error:", error);
    return NextResponse.json({ error: "Failed to reset demo data." }, { status: 500 });
  }
}
