import test from "node:test";
import assert from "node:assert/strict";
import {
  enforceRateLimit,
  enforceSameOrigin,
  parseJsonWithSizeLimit,
  sanitizeText,
  validateImageUpload,
} from "../src/lib/security";

test("enforceRateLimit allows up to maxRequests and returns 429 with Retry-After afterwards", async () => {
  const req = () =>
    new Request("http://localhost/api/test", {
      method: "POST",
      headers: { "x-real-ip": `198.51.100.${Math.floor(Math.random() * 200) + 10}` },
    });

  const sharedReq = req();
  assert.equal(enforceRateLimit(sharedReq, "write", 2, 60_000), null);
  assert.equal(enforceRateLimit(sharedReq, "write", 2, 60_000), null);

  const blocked = enforceRateLimit(sharedReq, "write", 2, 60_000);
  assert.ok(blocked);
  assert.equal(blocked.status, 429);
  assert.ok(blocked.headers.get("Retry-After"));
  assert.equal(blocked.headers.get("X-RateLimit-Remaining"), "0");
});

test("enforceSameOrigin allows matching Origin/Host and requests without Origin", () => {
  const noOrigin = new Request("https://app.example/api/test", { method: "POST" });
  assert.equal(enforceSameOrigin(noOrigin), null);

  const sameOrigin = new Request("https://app.example/api/test", {
    method: "POST",
    headers: { Origin: "https://app.example", Host: "app.example" },
  });
  assert.equal(enforceSameOrigin(sameOrigin), null);
});

test("validateImageUpload accepts valid JPEG and WebP headers and rejects empty payloads", () => {
  const jpegBytes = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
  const jpegRes = validateImageUpload(`data:image/jpeg;base64,${jpegBytes.toString("base64")}`);
  assert.equal(jpegRes.ok, true);

  const webpBytes = Buffer.from("RIFF\x24\x00\x00\x00WEBPVP8 ", "ascii");
  const webpRes = validateImageUpload(`data:image/webp;base64,${webpBytes.toString("base64")}`);
  assert.equal(webpRes.ok, true);

  const emptyRes = validateImageUpload("");
  assert.equal(emptyRes.ok, false);
});

test("parseJsonWithSizeLimit enforces size limits and accepts valid objects", async () => {
  const bigReq = new Request("http://localhost/api/test", {
    method: "POST",
    body: JSON.stringify({ data: "x".repeat(2048) }),
  });
  const tooLarge = await parseJsonWithSizeLimit(bigReq, 512);
  assert.equal(tooLarge.ok, false);
  if (!tooLarge.ok) assert.equal(tooLarge.response.status, 413);

  const okReq = new Request("http://localhost/api/test", {
    method: "POST",
    body: JSON.stringify({ title: "Broken streetlight" }),
  });
  const okRes = await parseJsonWithSizeLimit<{ title: string }>(okReq, 1024);
  assert.equal(okRes.ok, true);
  if (okRes.ok) assert.equal(okRes.data.title, "Broken streetlight");
});

test("sanitizeText strips event handlers, javascript: URIs, and truncates cleanly", () => {
  const dirty = '<img src=x onerror=alert(1)>javascript:void(0)  Civic   Issue ';
  const clean = sanitizeText(dirty, 30);
  assert.ok(!clean.toLowerCase().includes("javascript:"));
  assert.ok(!clean.toLowerCase().includes("onerror="));
  assert.ok(clean.length <= 30);
});
