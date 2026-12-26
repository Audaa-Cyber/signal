export type ValidatedReportPayload = {
  content: string;
  suppliedUrl: string;
  submittedType: string;
};

export type ReportPayloadValidation =
  | { ok: true; value: ValidatedReportPayload }
  | { ok: false; status: number; error: string };

export function validateReportPayload(payload: unknown): ReportPayloadValidation {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return { ok: false, status: 400, error: "Request body must be a JSON object." };
  }

  const record = payload as Record<string, unknown>;
  const content = typeof record.content === "string" ? record.content.trim() : "";
  if (content.length < 20 || content.length > 12_000) {
    return { ok: false, status: 400, error: "Report text must be between 20 and 12,000 characters." };
  }

  const suppliedUrl = typeof record.url === "string" ? record.url.trim() : "";
  if (suppliedUrl && !/^https?:\/\//i.test(suppliedUrl)) {
    return { ok: false, status: 400, error: "URL must start with http:// or https://." };
  }
  if (suppliedUrl.length > 2048) {
    return { ok: false, status: 400, error: "URL is too long." };
  }

  const submittedType = typeof record.kind === "string" && record.kind.trim()
    ? record.kind.trim().slice(0, 80)
    : "Suspicious activity";

  return { ok: true, value: { content, suppliedUrl, submittedType } };
}
