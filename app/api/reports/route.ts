import { createHmac } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { extractIntelligence } from "@/lib/intelligence";
import { getSupabaseAdmin } from "@/lib/supabase";

export const runtime = "nodejs";
const weights: Record<string, number> = { domain: 40, handle: 35, phone: 35, payment: 40, brand: 20 };
const MATCH_THRESHOLD = 35;


export async function POST(request: NextRequest) {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const clientIp = forwarded || request.headers.get("x-real-ip")?.trim() || "unknown";
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!serviceKey) return NextResponse.json({ error: "Report submission is temporarily unavailable." }, { status: 503 });

  let supabase: ReturnType<typeof getSupabaseAdmin>;
  let withinLimit: boolean | null = null;
  try {
    supabase = getSupabaseAdmin();
    const ipHash = createHmac("sha256", serviceKey).update(clientIp).digest("hex");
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

  try {
    const extracted = await extractIntelligence([content, suppliedUrl].filter(Boolean).join("\n"));
    const { data: report, error: reportError } = await supabase.from("reports").insert({
      content, category: extracted.category, submitted_type: payload.kind ?? "Suspicious activity",
      submitted_url: suppliedUrl || null, status: "new", is_simulated: false
    }).select("id, created_at").single();
    if (reportError) throw reportError;

    let savedIndicators: Array<{id:string;type:string;value:string;normalized_value:string}> = [];
    if (extracted.indicators.length) {
      const rows = extracted.indicators.map((indicator) => ({ ...indicator, report_id: report.id }));
      const { data, error } = await supabase.from("indicators").insert(rows).select("id,type,value,normalized_value");
      if (error) throw error;
      savedIndicators = data ?? [];
    }

    let campaign: { id: string; name: string; matchScore: number; shared: string[] } | null = null;
    const normalizedValues = [...new Set(savedIndicators.map((item) => item.normalized_value))];
    if (normalizedValues.length) {
      const { data: priorIndicators, error: priorError } = await supabase
        .from("indicators")
        .select("id,report_id,type,value,normalized_value")
        .neq("report_id", report.id)
        .in("normalized_value", normalizedValues)
        .limit(500);
      if (priorError) throw priorError;

      const grouped = new Map<string, NonNullable<typeof priorIndicators>>();
      for (const prior of priorIndicators ?? []) {
        const list = grouped.get(prior.report_id) ?? [];
        list.push(prior);
        grouped.set(prior.report_id, list);
      }
      const candidates = [...grouped.entries()].map(([reportId, prior]) => {
        const shared = savedIndicators.filter((incoming) => prior.some((item) => item.type === incoming.type && item.normalized_value === incoming.normalized_value));
        const uniqueTypes = new Set(shared.map((item) => item.type + ":" + item.normalized_value));
        const score = Math.min(100, [...uniqueTypes].reduce((sum, key) => {
          const type = key.split(":")[0];
          return sum + (weights[type] ?? 0);
        }, 0));
        return { reportId, prior, shared, score };
      }).filter((item) => item.score >= MATCH_THRESHOLD).sort((a,b) => b.score-a.score);

      if (candidates.length) {
        // Attach only to the strongest matching report to avoid silently merging separate clusters.
        const matchedReportIds = [candidates[0].reportId];
        const { data: existingLinks, error: linkError } = await supabase.from("campaign_reports").select("campaign_id").in("report_id", matchedReportIds).limit(1);
        if (linkError) throw linkError;
        let campaignId = existingLinks?.[0]?.campaign_id as string | undefined;
        let campaignName = `${extracted.category} pattern`;
        if (!campaignId) {
          const { data: created, error: campaignError } = await supabase.from("campaigns").insert({
            name: campaignName, category: extracted.category, confidence_label: "Possible connection",
            status: "unverified", summary: "Automatically grouped from exact shared indicators. Requires human review.", is_simulated: false
          }).select("id,name").single();
          if (campaignError) throw campaignError;
          campaignId = created.id;
          campaignName = created.name;
        } else {
          const { data: existingCampaign } = await supabase.from("campaigns").select("id,name").eq("id", campaignId).single();
          if (existingCampaign) campaignName = existingCampaign.name;
          await supabase.from("campaigns").update({ updated_at: new Date().toISOString() }).eq("id", campaignId);
        }

        const links = [{ campaign_id: campaignId, report_id: report.id, match_score: candidates[0].score }, { campaign_id: campaignId, report_id: candidates[0].reportId, match_score: candidates[0].score }];
        const { error: addLinksError } = await supabase.from("campaign_reports").upsert(links, { onConflict: "campaign_id,report_id", ignoreDuplicates: true });
        if (addLinksError) throw addLinksError;

        const evidenceRows = candidates[0].shared.map((shared) => {
          const current = savedIndicators.find((item) => item.type === shared.type && item.normalized_value === shared.normalized_value);
          return { campaign_id: campaignId, report_id: report.id, indicator_id: current?.id ?? null, evidence_type: shared.type, explanation: `Exact ${shared.type} match: ${shared.value}` };
        });
        if (evidenceRows.length) {
          const { error: evidenceError } = await supabase.from("report_evidence").insert(evidenceRows);
          if (evidenceError) throw evidenceError;
        }
        await supabase.from("reports").update({ status: "correlated" }).eq("id", report.id);
        campaign = { id: campaignId, name: campaignName, matchScore: candidates[0].score, shared: candidates[0].shared.map((item) => item.type + ": " + item.value) };
      }
    }

    return NextResponse.json({
      reportId: report.id, createdAt: report.created_at, category: extracted.category,
      indicators: extracted.indicators, tactics: extracted.tactics, summary: extracted.summary,
      correlation: campaign ? { status: "possible_match", ...campaign } : { status: "no_exact_match", note: "No existing report shared a strong exact indicator. Similar wording alone is not enough to create a campaign." }
    }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to save report.";
    const status = message.includes("not configured") ? 503 : 500;
    return NextResponse.json({ error: status === 503 ? message : "Report could not be saved. Check the server configuration." }, { status });
  }
}
