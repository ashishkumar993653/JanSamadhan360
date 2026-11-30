// API route: POST /api/ai/analyze — Gemini multimodal triage with rate limit, RBAC, and strict MIME validation
import { NextResponse } from "next/server";
import { analyzeGrievanceImage } from "@/lib/gemini";
import { requireRole } from "@/lib/auth";
import {
  enforceRateLimit,
  parseJsonWithSizeLimit,
  sanitizeText,
  validateImageUpload,
} from "@/lib/security";

export const maxDuration = 30;

export async function POST(req: Request) {
  const limited = enforceRateLimit(req, "ai", 15);
  if (limited) return limited;

  const auth = requireRole(req, ["CITIZEN", "OFFICER", "CM_COMMAND", "DEVELOPER"]);
  if (!auth.ok) return auth.response;

  const parsed = await parseJsonWithSizeLimit<{
    imageBase64?: unknown;
    mimeType?: unknown;
    voiceText?: unknown;
  }>(req);
  if (!parsed.ok) return parsed.response;

  const imageCheck = validateImageUpload(parsed.data.imageBase64, parsed.data.mimeType);
  if (!imageCheck.ok) {
    return NextResponse.json({ error: imageCheck.error }, { status: imageCheck.status });
  }

  const cleanVoiceText = sanitizeText(parsed.data.voiceText, 1000) || undefined;

  try {
    const analysis = await analyzeGrievanceImage(
      imageCheck.dataUrl,
      imageCheck.mimeType,
      cleanVoiceText
    );
    return NextResponse.json(analysis);
  } catch (error) {
    console.error("AI analyze error:", error);
    return NextResponse.json({ error: "AI analysis could not be completed." }, { status: 500 });
  }
}
