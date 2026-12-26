import { NextRequest, NextResponse } from "next/server";
import { extractIndicators } from "@/lib/intelligence";
import { getSupabaseAdmin } from "@/lib/supabase";

export const runtime = "nodejs";
const recentRequests = new Map<string, number[]>();

function rateLimited(ip: string) {
  const now = Date.now();
  const recent = (recentRequests.get(ip) ?? []).filter((time) => now - time < 60_000);
  if (recent.length >= 5) return true;
  recent.push(now);
  recentRequests.set(ip, recent);
  return false;
}

export async function POST(request: NextRequest) {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (rateLimited(forwarded)) return NextResponse.json({ error: "Too many submissions. Try again in a minute." }, { status: 429 });

  let payload: { content?: string; kind?: string; url?: string };
  try { payload = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 }); }

  const content = typeof payload.content === "string" ? payload.content.trim() : "";
  if (content.length < 20 || content.length > 12_000) return NextResponse.json({ error: "Report text must be between 20 and 12,000 characters." }, { status: 400 });
  const suppliedUrl = typeof payload.url === "string" ? payload.url.trim() : "";
  if (suppliedUrl && !/^https?:\/\//i.test(suppliedUrl)) return NextResponse.json({ error: "URL must start with http:// or https://." }, { status: 400 });

  try {
    const supabase = getSupabaseAdmin();
    const extracted = extractIndicators([content, suppliedUrl].filter(Boolean).join("\n"));
    const { data: report, error: reportError } = await supabase.from("reports").insert({
      content, category: extracted.category, submitted_type: payload.kind ?? "Suspicious activity",
      submitted_url: suppliedUrl || null, status: "new", is_simulated: false
    }).select("id, created_at").single();
    if (reportError) throw reportError;

    if (extracted.indicators.length) {
      const rows = extracted.indicators.map((indicator) => ({ ...indicator, report_id: report.id }));
      const { error: indicatorError } = await supabase.from("indicators").insert(rows);
      if (indicatorError) throw indicatorError;
    }

    return NextResponse.json({
      reportId: report.id,
      createdAt: report.created_at,
      category: extracted.category,
      indicators: extracted.indicators,
      tactics: extracted.tactics,
      summary: extracted.summary,
      correlation: { status: "pending", note: "Campaign correlation will run after the indicator index is connected." }
    }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to save report.";
    const status = message.includes("not configured") ? 503 : 500;
    return NextResponse.json({ error: status === 503 ? message : "Report could not be saved. Check the server configuration." }, { status });
  }
}
