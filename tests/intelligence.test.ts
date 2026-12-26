import { readBoundedJsonObject } from "../lib/request-json";
import { getTrustedClientIp } from "../lib/client-ip";
import { validateReportPayload } from "../lib/report-validation";
import { readFileSync } from "node:fs";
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
  const result = redactPublicText("Contact victim@example.com or +1 (415) 555-0132. password=hunter2 api_key=sk-secret https://example.com/?token=abc123");
  assert.ok(result.includes("[redacted email]"));
  assert.ok(result.includes("[redacted phone]"));
  assert.ok(result.includes("password=[redacted]"));
  assert.ok(!result.includes("victim@example.com"));
  assert.ok(!result.includes("hunter2"));
  assert.ok(result.includes("api_key=[redacted]"));
  assert.ok(result.includes("token=[redacted]"));
  assert.ok(!result.includes("sk-secret"));
  assert.ok(!result.includes("abc123"));
});


type EvaluationCase = {
  id: string;
  source: string;
  expected: Array<{ type: string; normalized_value: string }>;
  notExpected?: Array<{ type: string; normalized_value: string }>;
};

test("labelled extraction evaluation cases", () => {
  const fixture = JSON.parse(readFileSync("tests/fixtures/intelligence-cases.json", "utf8")) as {
    cases: EvaluationCase[];
    sourceEvidenceCases: Array<{ id: string; type: "payment" | "brand"; value: string; source: string; expected: boolean }>;
  };
  for (const example of fixture.cases) {
    const extracted = extractIndicators(example.source).indicators;
    for (const expected of example.expected) {
      assert.ok(
        extracted.some((item) => item.type === expected.type && item.normalized_value === expected.normalized_value),
        example.id + ": expected " + expected.type + " " + expected.normalized_value
      );
    }
    for (const rejected of example.notExpected ?? []) {
      assert.ok(
        !extracted.some((item) => item.type === rejected.type && item.normalized_value === rejected.normalized_value),
        example.id + ": unexpectedly extracted " + rejected.type + " " + rejected.normalized_value
      );
    }
  }
  for (const example of fixture.sourceEvidenceCases) {
    assert.equal(
      hasSourceEvidence(example.type, example.value, example.source),
      example.expected,
      example.id
    );
  }
});

test("source-evidence validation supports payment and brand values without inventing them", () => {
  assert.equal(hasSourceEvidence("payment", "0xA1B2C3D4", "Pay to 0xA1B2C3D4 before the deadline"), true);
  assert.equal(hasSourceEvidence("payment", "0xDEADBEEF", "Pay to 0xA1B2C3D4"), false);
  assert.equal(hasSourceEvidence("payment", "0xA1B2C3D4", "Pay to 0xA1B2C3D4FF"), false);
  assert.equal(hasSourceEvidence("brand", "ExampleBank", "The sender impersonates ExampleBank support"), true);
  assert.equal(hasSourceEvidence("brand", "OtherBank", "The sender impersonates ExampleBank support"), false);
  assert.equal(hasSourceEvidence("brand", "ExampleBank", "The sender impersonates OtherExampleBank support"), false);
});

test("international phone extraction accepts valid long numbers and rejects short codes", () => {
  const result = extractIndicators("Call +44 20 7946 0958 or use reference 1234567");
  assert.ok(result.indicators.some((item) => item.type === "phone" && item.normalized_value === "442079460958"));
  assert.ok(!result.indicators.some((item) => item.type === "phone" && item.normalized_value === "1234567"));
});


test("rejects malformed host labels instead of extracting a valid-looking suffix", () => {
  const result = extractIndicators("Open https://-bad-.example/login and https://good.example/path");
  assert.ok(!result.indicators.some((item) => item.type === "domain" && item.normalized_value === "bad-.example"));
  assert.ok(result.indicators.some((item) => item.type === "domain" && item.normalized_value === "good.example"));
});


test("report payload validation rejects malformed objects and short content", () => {
  assert.equal(validateReportPayload(null).ok, false);
  assert.equal(validateReportPayload([]).ok, false);
  assert.equal(validateReportPayload({ content: "too short" }).ok, false);
});

test("report payload validation rejects unsafe URL schemes and oversized values", () => {
  assert.equal(validateReportPayload({ content: "A suspicious message that is long enough", url: "javascript:alert(1)" }).ok, false);
  assert.equal(validateReportPayload({ content: "A suspicious message that is long enough", url: "https://example.com/" + "a".repeat(2050) }).ok, false);
  assert.equal(validateReportPayload({ content: "x".repeat(12_001) }).ok, false);
});

test("report payload validation accepts valid submissions and bounds the submitted type", () => {
  const result = validateReportPayload({ content: "A suspicious message that is long enough", url: "https://example.com/path", kind: "Suspicious website or URL" });
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.value.suppliedUrl, "https://example.com/path");
    assert.equal(result.value.submittedType, "Suspicious website or URL");
  }
});


test("production throttling requires a configured proxy-controlled single-IP header", () => {
  assert.equal(getTrustedClientIp(undefined, null, true), null);
  assert.equal(getTrustedClientIp("x-forwarded-for", null, true), null);
  assert.equal(getTrustedClientIp("x-forwarded-for", "203.0.113.8, 198.51.100.2", true), null);
  assert.equal(getTrustedClientIp("x-vercel-forwarded-for", "203.0.113.8", true), "203.0.113.8");
});

test("local development uses loopback only when the trusted proxy header is absent", () => {
  assert.equal(getTrustedClientIp(undefined, null, false), "127.0.0.1");
  assert.equal(getTrustedClientIp("x-real-ip", "not-an-ip", false), null);
});


test("bounded JSON parser rejects malformed, non-object, and oversized bodies", async () => {
  const malformed = await readBoundedJsonObject(new Request("http://localhost", { method: "POST", body: "{" }), 100);
  const array = await readBoundedJsonObject(new Request("http://localhost", { method: "POST", body: "[]" }), 100);
  const oversized = await readBoundedJsonObject(new Request("http://localhost", { method: "POST", body: JSON.stringify({ note: "x".repeat(100) }) }), 20);
  assert.equal(malformed.ok, false);
  assert.equal(array.ok, false);
  assert.equal(oversized.ok, false);
  if (!oversized.ok) assert.equal(oversized.status, 413);
});

test("bounded JSON parser returns a validated object within the byte limit", async () => {
  const parsed = await readBoundedJsonObject<{ action: string }>(
    new Request("http://localhost", { method: "POST", body: JSON.stringify({ action: "review" }) }),
    100
  );
  assert.equal(parsed.ok, true);
  if (parsed.ok) assert.equal(parsed.value.action, "review");
});
