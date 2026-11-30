// Security utilities: sliding-window rate limiting, payload size guard, MIME check, and HTML/XSS sanitizer
import { NextResponse } from "next/server";

export const MAX_PAYLOAD_BYTES = 5 * 1024 * 1024; // 5 MB
export const ALLOWED_IMAGE_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;

export const VALID_CATEGORIES = [
  "PWD_ROADS",
  "MUNICIPAL_SOLID_WASTE",
  "WATER_SUPPLY_SEWERAGE",
  "ELECTRICITY_DISCOM",
  "DISTRICT_ADMIN",
  "OTHER_PROBLEM",
] as const;

export const VALID_SEVERITIES = ["LOW", "MEDIUM", "HIGH", "CRITICAL_HAZARD"] as const;

export const VALID_COMPLAINT_STATUSES = [
  "SUBMITTED",
  "AI_TRIAGED",
  "ASSIGNED_OFFICER",
  "CONTRACTOR_DLP_CLAIMED",
  "IN_PROGRESS",
  "RESOLVED_PENDING_VERIFICATION",
  "CITIZEN_VERIFIED",
  "REOPENED_REJECTED",
  "ESCALATED_CM_COMMAND",
  "JUDICIAL_RED_ZONE",
] as const;

export const VALID_TENDER_STATUSES = [
  "ACTIVE",
  "DLP_ACTIVE",
  "DLP_EXPIRED",
  "COMPLETED",
] as const;

export const VALID_RBAC_ROLES = [
  "CITIZEN",
  "OFFICER",
  "CONTRACTOR",
  "CM_COMMAND",
  "JUDICIAL",
  "DEVELOPER",
] as const;

type RateBucket = Map<string, number[]>;

const globalForRateLimit = globalThis as unknown as {
  __js360RateLimitStore?: RateBucket;
};

const rateLimitStore: RateBucket =
  globalForRateLimit.__js360RateLimitStore || new Map<string, number[]>();

if (process.env.NODE_ENV !== "production") {
  globalForRateLimit.__js360RateLimitStore = rateLimitStore;
}

export function getClientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = req.headers.get("x-real-ip")?.trim();
  return realIp || "127.0.0.1";
}

/**
 * In-memory sliding-window rate limiter.
 * Returns a 429 NextResponse if limit exceeded, otherwise null.
 */
export function enforceRateLimit(
  req: Request,
  bucket: "ai" | "write" | "auth" | "dev",
  maxRequests: number,
  windowMs: number = 60_000
): NextResponse | null {
  const now = Date.now();
  const windowStart = now - windowMs;
  const ip = getClientIp(req);
  const key = `${bucket}:${ip}`;

  const existing = rateLimitStore.get(key) || [];
  const recent = existing.filter((ts) => ts > windowStart);

  if (recent.length >= maxRequests) {
    const oldestInWindow = recent[0] ?? now;
    const retryAfterSec = Math.max(1, Math.ceil((oldestInWindow + windowMs - now) / 1000));
    rateLimitStore.set(key, recent);
    return NextResponse.json(
      { error: "Too many requests. Please wait before trying again." },
      {
        status: 429,
        headers: {
          "Retry-After": String(retryAfterSec),
          "X-RateLimit-Limit": String(maxRequests),
          "X-RateLimit-Remaining": "0",
        },
      }
    );
  }

  recent.push(now);
  rateLimitStore.set(key, recent);

  // Light opportunistic cleanup if map grows large
  if (rateLimitStore.size > 1000) {
    for (const [k, timestamps] of rateLimitStore.entries()) {
      if (timestamps.every((ts) => ts <= windowStart)) {
        rateLimitStore.delete(k);
      }
    }
  }

  return null;
}

/**
 * Parses a JSON body while enforcing a strict 5MB byte-length ceiling.
 */
export async function parseJsonWithSizeLimit<T = Record<string, unknown>>(
  req: Request,
  maxBytes: number = MAX_PAYLOAD_BYTES
): Promise<{ ok: true; data: T } | { ok: false; response: NextResponse }> {
  const contentLengthHeader = req.headers.get("content-length");
  if (contentLengthHeader) {
    const declaredLen = Number(contentLengthHeader);
    if (Number.isFinite(declaredLen) && declaredLen > maxBytes) {
      return {
        ok: false,
        response: NextResponse.json(
          { error: "Payload exceeds maximum allowed size of 5MB." },
          { status: 413 }
        ),
      };
    }
  }

  let rawText: string;
  try {
    rawText = await req.text();
  } catch {
    return {
      ok: false,
      response: NextResponse.json({ error: "Invalid request body." }, { status: 400 }),
    };
  }

  if (Buffer.byteLength(rawText, "utf8") > maxBytes) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Payload exceeds maximum allowed size of 5MB." },
        { status: 413 }
      ),
    };
  }

  try {
    const data = JSON.parse(rawText) as T;
    if (!data || typeof data !== "object" || Array.isArray(data)) {
      return {
        ok: false,
        response: NextResponse.json({ error: "JSON object payload expected." }, { status: 400 }),
      };
    }
    return { ok: true, data };
  } catch {
    return {
      ok: false,
      response: NextResponse.json({ error: "Malformed JSON payload." }, { status: 400 }),
    };
  }
}

/**
 * Validates that an uploaded image is JPEG, PNG, or WebP and within 5MB decoded size.
 */
export function validateImageUpload(
  imageInput: unknown,
  declaredMimeType?: unknown
): { ok: true; mimeType: string; dataUrl: string } | { ok: false; error: string; status: number } {
  if (typeof imageInput !== "string" || !imageInput.trim()) {
    return { ok: false, error: "Live camera image is required.", status: 400 };
  }

  const trimmed = imageInput.trim();
  const dataUrlMatch = trimmed.match(/^data:([^;]+);base64,([A-Za-z0-9+/=\s]+)$/);

  let mimeType = typeof declaredMimeType === "string" ? declaredMimeType.trim().toLowerCase() : "";
  let base64Body = trimmed;

  if (dataUrlMatch) {
    mimeType = dataUrlMatch[1].toLowerCase();
    base64Body = dataUrlMatch[2].replace(/\s+/g, "");
  } else {
    // Reject non-data-URL paths or non-base64 strings
    if (!/^[A-Za-z0-9+/=\s]+$/.test(trimmed)) {
      return {
        ok: false,
        error: "Invalid image format. Only base64 JPEG, PNG, or WebP images are accepted.",
        status: 400,
      };
    }
    base64Body = trimmed.replace(/\s+/g, "");
  }

  if (!ALLOWED_IMAGE_MIME_TYPES.includes(mimeType as (typeof ALLOWED_IMAGE_MIME_TYPES)[number])) {
    return {
      ok: false,
      error: "Unsupported image MIME type. Allowed types: image/jpeg, image/png, image/webp.",
      status: 400,
    };
  }

  // Approximate decoded byte length from base64
  const padding = base64Body.endsWith("==") ? 2 : base64Body.endsWith("=") ? 1 : 0;
  const decodedBytes = Math.floor((base64Body.length * 3) / 4) - padding;
  if (decodedBytes <= 0) {
    return { ok: false, error: "Empty image payload.", status: 400 };
  }
  if (decodedBytes > MAX_PAYLOAD_BYTES) {
    return { ok: false, error: "Image exceeds 5MB maximum allowed size.", status: 413 };
  }

  const normalizedDataUrl = `data:${mimeType};base64,${base64Body}`;
  return { ok: true, mimeType, dataUrl: normalizedDataUrl };
}

/**
 * Strips HTML/script/style tags and dangerous URI patterns, enforces max length.
 */
export function sanitizeText(value: unknown, maxLength: number = 500): string {
  if (typeof value !== "string") return "";
  return value
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?>[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/javascript\s*:/gi, "")
    .replace(/on\w+\s*=/gi, "")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLength);
}
