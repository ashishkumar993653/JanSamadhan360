import test from "node:test";
import assert from "node:assert/strict";
import { hashPassword, verifyPassword, createSignedSessionToken, verifySignedSessionToken } from "../src/lib/auth";
import { buildAuditHash, sha256, verifyAuditChain } from "../src/lib/hash";

process.env.SESSION_SECRET = "test-secret-that-is-long-enough-to-be-safe-123456";

test("scrypt password hashes verify correctly", async () => {
  const hash = await hashPassword("TestPassword123");
  assert.equal(await verifyPassword("TestPassword123", hash), true);
  assert.equal(await verifyPassword("wrong-password", hash), false);
});

test("signed sessions verify and reject tampering", () => {
  const token = createSignedSessionToken({ role: "CITIZEN", userId: "user-1" });
  assert.equal(verifySignedSessionToken(token)?.userId, "user-1");
  assert.equal(verifySignedSessionToken(`${token}x`), null);
});

test("audit chain covers the event notes", () => {
  const timestamp = new Date("2026-01-01T00:00:00.000Z");
  const previousHash = sha256("genesis-JS-TEST-001");
  const notes = "Evidence note";
  const currentHash = buildAuditHash(previousHash, timestamp, "TEST", "Tester", notes);
  const event = { timestamp, action: "TEST", performedBy: "Tester", notes, previousHash, currentHash };
  const valid = verifyAuditChain([event], currentHash, previousHash);
  const tampered = verifyAuditChain([{ ...event, notes: "Changed note" }], currentHash, previousHash);
  const wrongRoot = verifyAuditChain([event], currentHash, sha256("wrong-root"));
  assert.equal(valid.verified, true);
  assert.equal(tampered.verified, false);
  assert.equal(wrongRoot.verified, false);
});


test("session signing rejects placeholder secrets", () => {
  const original = process.env.SESSION_SECRET;
  try {
    process.env.SESSION_SECRET = "replace_with_a_random_secret_at_least_32_bytes";
    assert.throws(() => createSignedSessionToken("CITIZEN"), /SESSION_SECRET/);
  } finally {
    if (original === undefined) delete process.env.SESSION_SECRET;
    else process.env.SESSION_SECRET = original;
  }
});
