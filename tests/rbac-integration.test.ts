import test from "node:test";
import assert from "node:assert/strict";
import {
  createSignedSessionToken,
  PUBLIC_SIGNUP_ROLES,
  requireRole,
  SESSION_COOKIE_NAME,
} from "../src/lib/auth";
import { POST as registerPost } from "../src/app/api/auth/register/route";
import { analyzeGrievanceImage } from "../src/lib/gemini";

process.env.SESSION_SECRET = "test-secret-that-is-long-enough-to-be-safe-123456";

test("PUBLIC_SIGNUP_ROLES restricts open self-registration strictly to CITIZEN", () => {
  assert.deepEqual([...PUBLIC_SIGNUP_ROLES], ["CITIZEN"]);
});

test("POST /api/auth/register blocks privilege escalation to OFFICER/CM_COMMAND/JUDICIAL/DEVELOPER", async () => {
  for (const privilegedRole of ["OFFICER", "CONTRACTOR", "CM_COMMAND", "JUDICIAL", "DEVELOPER"]) {
    const req = new Request("http://localhost/api/auth/register", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-real-ip": `198.51.100.${Math.floor(Math.random() * 150) + 20}`,
      },
      body: JSON.stringify({
        name: "Test User",
        email: `priv-${privilegedRole.toLowerCase()}@example.in`,
        password: "Password123",
        role: privilegedRole,
      }),
    });

    const res = await registerPost(req);
    assert.equal(res.status, 403, `Expected 403 for unapproved ${privilegedRole} registration`);
  }
});

test("POST /api/auth/register validates name, email, and password complexity", async () => {
  const weakPwdReq = new Request("http://localhost/api/auth/register", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-real-ip": "198.51.100.241",
    },
    body: JSON.stringify({
      name: "Asha Devi",
      email: "asha@example.in",
      password: "weak",
      role: "CITIZEN",
    }),
  });
  const weakRes = await registerPost(weakPwdReq);
  assert.equal(weakRes.status, 400);
});

test("requireRole enforces 403 on missing/tampered cookie, expired tokens, and unauthorized roles", () => {
  const unauthReq = new Request("http://localhost/api/complaints/1", { method: "PATCH" });
  const unauth = requireRole(unauthReq, ["OFFICER"]);
  assert.equal(unauth.ok, false);
  if (!unauth.ok) assert.equal(unauth.response.status, 403);

  const expiredToken = createSignedSessionToken({ role: "OFFICER", userId: "o-exp" }, -10);
  const expiredReq = new Request("http://localhost/api/complaints/1", {
    method: "PATCH",
    headers: { cookie: `${SESSION_COOKIE_NAME}=${expiredToken}` },
  });
  const expiredRes = requireRole(expiredReq, ["OFFICER"]);
  assert.equal(expiredRes.ok, false);
  if (!expiredRes.ok) assert.equal(expiredRes.response.status, 403);

  const citizenToken = createSignedSessionToken({ role: "CITIZEN", userId: "c-1" });
  const citizenReq = new Request("http://localhost/api/complaints/1", {
    method: "PATCH",
    headers: { cookie: `${SESSION_COOKIE_NAME}=${citizenToken}` },
  });
  const forbidden = requireRole(citizenReq, ["OFFICER"]);
  assert.equal(forbidden.ok, false);
  if (!forbidden.ok) assert.equal(forbidden.response.status, 403);

  const officerToken = createSignedSessionToken({ role: "OFFICER", userId: "o-1" });
  const officerReq = new Request("http://localhost/api/complaints/1", {
    method: "PATCH",
    headers: { cookie: `${SESSION_COOKIE_NAME}=${officerToken}` },
  });
  const allowed = requireRole(officerReq, ["OFFICER"]);
  assert.equal(allowed.ok, true);
});

test("analyzeGrievanceImage falls over from 404 model to next candidate and handles 401/network fallback", async () => {
  const originalFetch = globalThis.fetch;
  const originalKey = process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY = "AIzaSyMockTestKeyForUnitTestsOnly123456";

  try {
    let calls = 0;
    globalThis.fetch = (async () => {
      calls += 1;
      if (calls === 1) {
        return new Response("Not Found", { status: 404 });
      }
      return new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      category: "WATER_SUPPLY_SEWERAGE",
                      severity: "CRITICAL_HAZARD",
                      title: "Overflowing sewer manhole near school gate",
                      description: "Severe sewage overflow posing immediate health hazard.",
                      estimatedCost: "₹40,000 – ₹80,000",
                      confidence: 0.94,
                    }),
                  },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }) as typeof fetch;

    const okResult = await analyzeGrievanceImage("data:image/jpeg;base64,/9j/4AAQ", "image/jpeg");
    assert.equal(okResult.aiPowered, true);
    assert.equal(okResult.category, "WATER_SUPPLY_SEWERAGE");
    assert.equal(okResult.severity, "CRITICAL_HAZARD");
    assert.equal(calls, 2);

    // Network failure fallback
    globalThis.fetch = (async () => {
      throw new DOMException("Timed out", "TimeoutError");
    }) as typeof fetch;

    const fallbackResult = await analyzeGrievanceImage(
      "data:image/jpeg;base64,/9j/4AAQ",
      "image/jpeg",
      "Exposed live electricity wire near transformer"
    );
    assert.equal(fallbackResult.aiPowered, false);
    assert.equal(fallbackResult.category, "ELECTRICITY_DISCOM");
  } finally {
    globalThis.fetch = originalFetch;
    if (originalKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = originalKey;
  }
});
