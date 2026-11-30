import test from "node:test";
import assert from "node:assert/strict";
import { NextRequest } from "next/server";
import { middleware } from "../src/middleware";
import { buildAuditHash, sha256, verifyAuditChain } from "../src/lib/hash";

test("middleware blocks mutating requests on /api/judicial with 405 and Allow: GET", () => {
  const req = new NextRequest("https://jansamadhan360.vercel.app/api/judicial", {
    method: "POST",
  });
  const res = middleware(req);
  assert.equal(res.status, 405);
  assert.equal(res.headers.get("Allow"), "GET");
  assert.equal(res.headers.get("X-Frame-Options"), "DENY");
  assert.equal(res.headers.get("X-Content-Type-Options"), "nosniff");
});

test("middleware enforces same-origin on mutating API routes and attaches security headers", () => {
  const crossOrigin = new NextRequest("https://jansamadhan360.vercel.app/api/complaints", {
    method: "POST",
    headers: {
      origin: "https://evil.example.com",
      host: "jansamadhan360.vercel.app",
    },
  });
  const blocked = middleware(crossOrigin);
  assert.equal(blocked.status, 403);

  const sameOrigin = new NextRequest("https://jansamadhan360.vercel.app/api/complaints", {
    method: "POST",
    headers: {
      origin: "https://jansamadhan360.vercel.app",
      host: "jansamadhan360.vercel.app",
    },
  });
  const allowed = middleware(sameOrigin);
  assert.equal(allowed.status, 200);
  assert.equal(allowed.headers.get("Cross-Origin-Opener-Policy"), "same-origin");
  assert.ok(allowed.headers.get("Strict-Transport-Security"));
});

test("verifyAuditChain validates multi-block chains and detects broken links or tail mismatches", () => {
  const genesis = sha256("genesis-test");
  const t1 = new Date("2026-02-01T10:00:00.000Z");
  const t2 = new Date("2026-02-01T12:00:00.000Z");

  const h1 = buildAuditHash(genesis, t1, "SUBMITTED", "Citizen", "Initial filing");
  const h2 = buildAuditHash(h1, t2, "ASSIGNED_OFFICER", "System", "Auto-routed to PWD");

  const blocks = [
    {
      timestamp: t1,
      action: "SUBMITTED",
      performedBy: "Citizen",
      notes: "Initial filing",
      previousHash: genesis,
      currentHash: h1,
    },
    {
      timestamp: t2,
      action: "ASSIGNED_OFFICER",
      performedBy: "System",
      notes: "Auto-routed to PWD",
      previousHash: h1,
      currentHash: h2,
    },
  ];

  const valid = verifyAuditChain(blocks, h2, genesis);
  assert.equal(valid.verified, true);
  assert.equal(valid.checkedBlocks, 2);

  const tailMismatch = verifyAuditChain(blocks, sha256("tampered-tail"), genesis);
  assert.equal(tailMismatch.verified, false);
  assert.equal(tailMismatch.brokenAtIndex, 1);

  const brokenLink = verifyAuditChain(
    [blocks[0], { ...blocks[1], previousHash: sha256("wrong-prev") }],
    h2,
    genesis
  );
  assert.equal(brokenLink.verified, false);
  assert.equal(brokenLink.brokenAtIndex, 1);
});
