import test from "node:test";
import assert from "node:assert/strict";
import { validateImageUpload, sanitizeText, parseJsonWithSizeLimit, enforceSameOrigin, getClientIp } from "../src/lib/security";

const pngSignature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);

test("image upload accepts matching PNG signature", () => {
  const result = validateImageUpload(`data:image/png;base64,${pngSignature.toString("base64")}`);
  assert.equal(result.ok, true);
  if (result.ok) assert.equal(result.mimeType, "image/png");
});

test("image upload rejects a spoofed MIME type", () => {
  const jpegLike = Buffer.from([0xff, 0xd8, 0xff, 0x00]);
  const result = validateImageUpload(`data:image/png;base64,${jpegLike.toString("base64")}`);
  assert.equal(result.ok, false);
});

test("image upload rejects malformed Base64", () => {
  const result = validateImageUpload("data:image/png;base64,%%%bad%%%");
  assert.equal(result.ok, false);
});

test("sanitizeText strips markup and control characters", () => {
  assert.equal(sanitizeText("<script>alert(1)</script>Hello\u0000 world"), "Hello world");
});

test("JSON parser rejects arrays and malformed request bodies", async () => {
  const arrayResult = await parseJsonWithSizeLimit(new Request("http://localhost/api", { method: "POST", body: "[]" }));
  assert.equal(arrayResult.ok, false);
  const malformedResult = await parseJsonWithSizeLimit(new Request("http://localhost/api", { method: "POST", body: "{" }));
  assert.equal(malformedResult.ok, false);
});

test("same-origin guard rejects cross-origin browser requests", () => {
  const result = enforceSameOrigin(new Request("https://app.example/api", { method: "POST", headers: { Origin: "https://attacker.example" } }));
  assert.equal(result?.status, 403);
});


test("client IP prefers the proxy-provided single-client header", () => {
  const req = new Request("http://localhost", { headers: { "x-real-ip": "203.0.113.8", "x-forwarded-for": "198.51.100.4, 203.0.113.9" } });
  assert.equal(getClientIp(req), "203.0.113.8");
});

test("client IP uses the right-most forwarded hop when no real-IP header exists", () => {
  const req = new Request("http://localhost", { headers: { "x-forwarded-for": "198.51.100.4, 203.0.113.9" } });
  assert.equal(getClientIp(req), "203.0.113.9");
});
