import { createHmac } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { extractIntelligence } from "@/lib/intelligence";
import { getSupabaseAdmin } from "@/lib/supabase";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const clientIp = forwarded || request.headers.get("x-real-ip")?.trim() || "unknown";
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const hmacSecret = process.env.RATE_LIMIT_HMAC_SECRET;
  if (!serviceKey || !hmacSecret) return NextResponse.json({ error: "Report submission is temporarily unavailable." }, { status: 503 });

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
      return NextResponse.json({ error: "Report submission is temporarily unavailable." }, { status: 503 });
    }
    withinLimit = data;
  } catch {
    return NextResponse.json({ error: "Report submission is temporarily unavailable." }, { status: 503 });
  }
  if (!withinLimit) return NextResponse.json({ error: "Too many submissions. Try again in a minute." }, { status: 429 });

  let payload: { content?: string; kind?: string; url?: string };
  try { payload = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 }); }

  const content = typeof payload.content === "string" ? payload.content.trim() : "";
  if (content.length < 20 || content.length > 12_000) return NextResponse.json({ error: "Report text must be between 20 and 12,000 characters." }, { status: 400 });
  const suppliedUrl = typeof payload.url === "string" ? payload.url.trim() : "";
  if (suppliedUrl && !/^https?:\/\//i.test(suppliedUrl)) return NextResponse.json({ error: "URL must start with http:// or https://." }, { status: 400 });
  if (suppliedUrl.length > 2048) return NextResponse.json({ error: "URL is too long." }, { status: 400 });
  const submittedType = typeof payload.kind === "string" && payload.kind.trim()
    ? payload.kind.trim().slice(0, 80)
    : "Suspicious activity";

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
    const message = error instanceof Error ? error.message : "Unable to save report.";
    const status = message.includes("not configured") ? 503 : 500;
    return NextResponse.json({ error: status === 503 ? message : "Report could not be saved. Check the server configuration." }, { status });
  }
}
