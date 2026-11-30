import test from "node:test";
import assert from "node:assert/strict";
import {
  formatDate,
  formatDateTime,
  formatINR,
  getDistanceMeters,
  getDaysOverdue,
  getDaysRemaining,
  slaBadgeColor,
} from "../src/lib/utils";
import { DEPT_LABELS, REPORT_CATEGORIES, ROLE_CONFIG } from "../src/lib/types";
import { analyzeGrievanceImage } from "../src/lib/gemini";

test("formatINR formats crores, lakhs, and standard rupee amounts", () => {
  assert.equal(formatINR(25000000), "₹2.50 Cr");
  assert.equal(formatINR(350000), "₹3.50 L");
  assert.equal(formatINR(9500), "₹9,500");
});

test("getDistanceMeters computes accurate Haversine distance", () => {
  const zero = getDistanceMeters(25.3176, 82.9739, 25.3176, 82.9739);
  assert.equal(zero, 0);

  // Roughly 1.1 km north
  const dist = getDistanceMeters(25.3176, 82.9739, 25.3276, 82.9739);
  assert.ok(dist > 1050 && dist < 1150, `Expected ~1111m, got ${dist}`);
});

test("SLA deadline helpers and date formatters handle all severity bands", () => {
  const twoDaysAgo = new Date(Date.now() - 2 * 86400000);
  const twentyDaysAgo = new Date(Date.now() - 20 * 86400000);
  const fortyDaysAgo = new Date(Date.now() - 40 * 86400000);
  const fiveDaysAhead = new Date(Date.now() + 5 * 86400000);

  assert.ok(getDaysOverdue(twoDaysAgo) >= 2);
  assert.ok(getDaysRemaining(fiveDaysAhead) >= 5);
  assert.equal(slaBadgeColor(twoDaysAgo, true), "bg-green-600 text-white");
  assert.equal(slaBadgeColor(twoDaysAgo, false), "bg-orange-500 text-white");
  assert.equal(slaBadgeColor(twentyDaysAgo, false), "bg-red-600 text-white");
  assert.equal(slaBadgeColor(fortyDaysAgo, false), "bg-red-900 text-white animate-pulse");
  assert.equal(slaBadgeColor(fiveDaysAhead, false), "bg-green-700 text-white");
  assert.ok(formatDate(twoDaysAgo).length > 4);
  assert.ok(formatDateTime(twoDaysAgo).length > 8);
});

test("DEPT_LABELS and ROLE_CONFIG expose expected civic categories and roles", () => {
  assert.ok(DEPT_LABELS.PWD_ROADS);
  assert.ok(DEPT_LABELS.OTHER_PROBLEM);
  assert.ok(REPORT_CATEGORIES.includes("OTHER_PROBLEM"));
  assert.equal(Object.keys(ROLE_CONFIG).length, 6);
});

test("analyzeGrievanceImage returns deterministic fallback classification without API key", async () => {
  const originalKey = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;

  try {
    const result = await analyzeGrievanceImage(
      "data:image/png;base64,iVBORw0KGgo=",
      "Deep pothole on main road near Sigra",
      "Varanasi"
    );
    assert.equal(result.category, "PWD_ROADS");
    assert.ok(["HIGH", "CRITICAL_HAZARD", "MEDIUM", "LOW"].includes(result.severity));
    assert.ok(result.title.length > 0);
    assert.equal(result.aiPowered, false);
  } finally {
    if (originalKey !== undefined) process.env.GEMINI_API_KEY = originalKey;
  }
});
