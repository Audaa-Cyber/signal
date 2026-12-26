import assert from "node:assert/strict";
import test from "node:test";
import { extractIndicators, hasSourceEvidence } from "../lib/intelligence";

test("normalizes URL domains and removes scheme, www, and path", () => {
  const result = extractIndicators("The message points to HTTPS://WWW.Example.com/login?next=wallet");
  assert.ok(result.indicators.some((item) => item.type === "domain" && item.normalized_value === "example.com"));
});

test("normalizes international phone numbers and rejects short numeric references", () => {
  const result = extractIndicators("Call +1 (415) 555-0132. Reference code 123456789.");
  assert.ok(result.indicators.some((item) => item.type === "phone" && item.normalized_value === "14155550132"));
  assert.ok(!result.indicators.some((item) => item.type === "phone" && item.normalized_value === "123456789"));
});

test("does not mistake an email domain for a social handle", () => {
  const result = extractIndicators("Email support@example.com or contact @real_support");
  assert.ok(!result.indicators.some((item) => item.type === "handle" && item.normalized_value === "@example"));
  assert.ok(result.indicators.some((item) => item.type === "handle" && item.normalized_value === "@real_support"));
});

test("deduplicates repeated indicators by type and normalized value", () => {
  const result = extractIndicators("Visit example.com and https://www.example.com/login");
  assert.equal(result.indicators.filter((item) => item.type === "domain" && item.normalized_value === "example.com").length, 1);
});

test("keeps classifications explicitly preliminary", () => {
  const result = extractIndicators("Urgent: verify your account immediately.");
  assert.equal(result.category, "Phishing");
  assert.ok(result.tactics.includes("credential harvesting language"));
  assert.match(result.summary, /unverified/i);
});

test("AI indicator validation rejects values not present in the source", () => {
  assert.equal(hasSourceEvidence("domain", "evil.example", "The message links to example.com"), false);
  assert.equal(hasSourceEvidence("domain", "example.com", "The message links to https://example.com/login"), true);
});

test("AI indicator validation does not infer a handle from an email address", () => {
  assert.equal(hasSourceEvidence("handle", "@example", "Email support@example.com"), false);
  assert.equal(hasSourceEvidence("handle", "@real_support", "Contact @real_support"), true);
});


test("public summary redaction masks contact, phone, and credential values", async () => {
  const { redactPublicText } = await import("../lib/redaction");
  const result = redactPublicText("Contact victim@example.com or +1 (415) 555-0132. password=hunter2");
  assert.ok(result.includes("[redacted email]"));
  assert.ok(result.includes("[redacted phone]"));
  assert.ok(result.includes("password=[redacted]"));
  assert.ok(!result.includes("victim@example.com"));
  assert.ok(!result.includes("hunter2"));
});
