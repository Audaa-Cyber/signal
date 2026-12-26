import { createHmac } from "node:crypto";
import { isIP } from "node:net";
import { NextRequest, NextResponse } from "next/server";
import { extractIntelligence } from "@/lib/intelligence";
import { getSupabaseAdmin } from "@/lib/supabase";
import { logOperationalEvent } from "@/lib/logger";
import { validateReportPayload } from "@/lib/report-validation";

export const runtime = "nodejs";

type ReportPayload = { content?: unknown; kind?: unknown; url?: unknown };

async function readBoundedJson(request: NextRequest): Promise<{ payload?: ReportPayload; status?: number; error?: string }> {
  const reader = request.body?.getReader();
  if (!reader) return { status: 400, error: "Request body is required." };

  const decoder = new TextDecoder();
  let body = "";
  let size = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 16_384) {
        await reader.cancel();
        return { status: 413, error: "Request body is too large." };
      }
      body += decoder.decode(value, { stream: true });
    }
    body += decoder.decode();
    const parsed: unknown = JSON.parse(body);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return { status: 400, error: "Request body must be a JSON object." };
    }
    return { payload: parsed as ReportPayload };
  } catch {
    return { status: 400, error: "Invalid JSON body." };
  }
}

export async function POST(request: NextRequest) {
  const trustedHeader = process.env.TRUSTED_CLIENT_IP_HEADER?.trim().toLowerCase() ?? "";
  const headerNameIsValid = /^[a-z0-9-]+$/.test(trustedHeader);
  const rawClientIp = headerNameIsValid ? request.headers.get(trustedHeader)?.trim() ?? "" : "";
  const clientIp = rawClientIp && isIP(rawClientIp) ? rawClientIp
    : process.env.NODE_ENV !== "production" && !rawClientIp ? "127.0.0.1" : "";
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const hmacSecret = process.env.RATE_LIMIT_HMAC_SECRET;
  if (!serviceKey || !hmacSecret || !clientIp) {
    logOperationalEvent("report_submission_unavailable", "warn", {
      code: !serviceKey || !hmacSecret ? "missing_server_secret" : "trusted_client_ip_unavailable",
      status: 503,
    });
    return NextResponse.json({ error: "Report submission is temporarily unavailable." }, { status: 503 });
  }

  let supabase: ReturnType<typeof getSupabaseAdmin>;
  let withinLimit: boolean | null = null;
  try {
    supabase = getSupabaseAdmin();
    const ipHash = createHmac("sha256", hmacSecret).update(clientIp).digest("hex");
    const { data, error: rateLimitError } = await supabase.rpc("consume_report_rate_limit", {
      p_key_hash: ipHash,
      p_max_requests: 5,
      p_window_seconds: 60
    });
    if (rateLimitError) {
      logOperationalEvent("report_rate_limit_unavailable", "error", { code: "rate_limit_rpc_error", status: 503 });
      return NextResponse.json({ error: "Report submission is temporarily unavailable." }, { status: 503 });
    }
    withinLimit = data;
  } catch {
    logOperationalEvent("report_rate_limit_unavailable", "error", { code: "rate_limit_connection_error", status: 503 });
    return NextResponse.json({ error: "Report submission is temporarily unavailable." }, { status: 503 });
  }
  if (!withinLimit) return NextResponse.json({ error: "Too many submissions. Try again in a minute." }, { status: 429 });

  const parsedBody = await readBoundedJson(request);
  if (!parsedBody.payload) {
    return NextResponse.json({ error: parsedBody.error ?? "Invalid JSON body." }, { status: parsedBody.status ?? 400 });
  }
  const validation = validateReportPayload(parsedBody.payload);
  if (!validation.ok) {
    return NextResponse.json({ error: validation.error }, { status: validation.status });
  }
  const { content, suppliedUrl, submittedType } = validation.value;

  try {
    const extracted = await extractIntelligence([content, suppliedUrl].filter(Boolean).join("\n"));
    const safeIndicators = extracted.indicators.slice(0, 40).flatMap((indicator) => {
      if (!["domain", "handle", "phone", "payment", "brand"].includes(indicator.type)) return [];
      const value = indicator.value.trim().slice(0, 300);
      const normalized_value = indicator.normalized_value.trim().slice(0, 300);
      return value && normalized_value ? [{ type: indicator.type, value, normalized_value }] : [];
    });

    const { data: ingestion, error: ingestionError } = await supabase.rpc("ingest_report", {
      p_content: content,
      p_category: extracted.category.slice(0, 80),
      p_submitted_type: submittedType,
      p_submitted_url: suppliedUrl || null,
      p_indicators: safeIndicators
    });
    if (ingestionError || !ingestion) throw ingestionError ?? new Error("Report ingestion returned no result.");

    const result = ingestion as {
      reportId: string;
      createdAt: string;
      correlation: Record<string, unknown>;
    };

    return NextResponse.json({
      reportId: result.reportId,
      createdAt: result.createdAt,
      category: extracted.category,
      indicators: safeIndicators,
      tactics: extracted.tactics,
      summary: extracted.summary,
      correlation: result.correlation
    }, { status: 201 });
  } catch (error) {
    logOperationalEvent("report_ingestion_failed", "error", { code: "ingest_rpc_or_extraction_error", status: 500 });
    const message = error instanceof Error ? error.message : "Unable to save report.";
    const status = message.includes("not configured") ? 503 : 500;
    return NextResponse.json({ error: status === 503 ? message : "Report could not be saved. Check the server configuration." }, { status });
  }
}
