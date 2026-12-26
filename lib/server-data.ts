import { getSupabaseAdmin } from "@/lib/supabase";
import { campaigns as demoCampaigns, reports as demoReports } from "@/lib/data";
import { redactPublicText } from "@/lib/redaction";

export type PublicReport = {
  id: string;
  title: string;
  category: string;
  source: string;
  time: string;
  status: "Correlated" | "Review" | "New";
  simulated: boolean;
};

export type PublicCampaign = {
  id: string;
  name: string;
  category: string;
  reports: number;
  confidence: string;
  updated: string;
  indicators: string[];
  simulated: boolean;
};

export type DashboardStats = { reports: number; campaigns: number; indicators: number; review: number };

const configured = () => Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);

function relativeTime(value: string) {
  const seconds = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 1000));
  if (seconds < 60) return "just now";
  if (seconds < 3600) return `${Math.floor(seconds / 60)} min ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)} hr ago`;
  return `${Math.floor(seconds / 86400)} days ago`;
}

function displayIndicator(type: string, value: string) {
  if (type === "phone" || type === "payment") return `${type}: •••••${value.slice(-3)}`;
  return `${type}: ${value}`;
}

function titleFor(type: string, category: string) {
  const labels: Record<string, string> = {
    "Suspicious message": "Suspicious message submitted",
    "Suspicious website or URL": "Suspicious website reported",
    "Impersonation account": "Possible impersonation account reported",
    "Payment request": "Suspicious payment request reported",
    "Other suspicious activity": "Suspicious activity reported",
  };
  return labels[type] ?? `${category} report`;
}

export async function getRecentReports(): Promise<PublicReport[]> {
  if (!configured()) return demoReports.map((item) => ({ ...item, simulated: true }));
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase.from("reports")
    .select("id,category,submitted_type,status,is_simulated,created_at")
    .order("created_at", { ascending: false }).limit(12);
  if (error) throw new Error("Could not load reports from the intelligence database.");
  return (data ?? []).map((item) => ({
    id: item.id,
    title: titleFor(item.submitted_type, item.category),
    category: item.category,
    source: "Community submission",
    time: relativeTime(item.created_at),
    status: item.status === "correlated" ? "Correlated" : item.status === "review" ? "Review" : "New",
    simulated: item.is_simulated,
  }));
}

export async function getCampaigns(): Promise<PublicCampaign[]> {
  if (!configured()) return demoCampaigns.map((item) => ({ ...item, simulated: true }));
  const supabase = getSupabaseAdmin();
  const { data: rows, error } = await supabase.from("campaigns")
    .select("id,name,category,confidence_label,status,is_simulated,updated_at")
    .neq("status", "dismissed").order("updated_at", { ascending: false }).limit(30);
  if (error) throw new Error("Could not load campaigns from the intelligence database.");
  if (!rows?.length) return [];
  const ids = rows.map((item) => item.id);
  const { data: links, error: linksError } = await supabase.from("campaign_reports")
    .select("campaign_id,report_id,match_score").in("campaign_id", ids);
  if (linksError) throw new Error("Could not load campaign evidence links.");
  const { data: evidenceRows, error: evidenceError } = await supabase.from("report_evidence")
    .select("campaign_id,indicator_id").in("campaign_id", ids).not("indicator_id", "is", null);
  if (evidenceError) throw new Error("Could not load campaign evidence.");
  const indicatorIds = [...new Set((evidenceRows ?? []).map((item) => item.indicator_id).filter((id): id is string => Boolean(id)))];
  const { data: indicators, error: indicatorsError } = indicatorIds.length
    ? await supabase.from("indicators").select("id,type,value").in("id", indicatorIds)
    : { data: [], error: null };
  if (indicatorsError) throw new Error("Could not load campaign indicators.");
  return rows.map((item) => {
    const linked = (links ?? []).filter((link) => link.campaign_id === item.id);
    const campaignEvidence = (evidenceRows ?? []).filter((evidence) => evidence.campaign_id === item.id);
    const evidenceIds = new Set(campaignEvidence.map((evidence) => evidence.indicator_id));
    const values = (indicators ?? []).filter((indicator) => evidenceIds.has(indicator.id));
    const unique = [...new Set(values.map((indicator) => displayIndicator(indicator.type, indicator.value)))];
    return {
      id: item.id, name: item.name, category: item.category,
      reports: linked.length, confidence: item.confidence_label,
      updated: relativeTime(item.updated_at), indicators: unique.slice(0, 8),
      simulated: item.is_simulated,
    };
  });
}

export async function getCampaignDetail(id: string) {
  if (!configured()) return demoCampaigns.find((item) => item.id === id) ? {
    ...demoCampaigns.find((item) => item.id === id)!, simulated: true,
    status: "unverified", summary: "Illustrative seed campaign, not a verified finding.",
    relatedReports: demoReports.slice(0, 3).map((item) => ({ ...item, simulated: true })), evidence: [],
  } : null;
  const supabase = getSupabaseAdmin();
  const { data: campaign, error } = await supabase.from("campaigns")
    .select("id,name,category,confidence_label,status,summary,is_simulated,updated_at")
    .eq("id", id).maybeSingle();
  if (error) throw new Error("Could not load campaign details.");
  if (!campaign) return null;
  const { data: links, error: linksError } = await supabase.from("campaign_reports")
    .select("report_id,match_score").eq("campaign_id", id);
  if (linksError) throw new Error("Could not load campaign report links.");
  const reportIds = (links ?? []).map((item) => item.report_id);
  const [{ data: indicators, error: indicatorError }, { data: evidence, error: evidenceError }, { data: reportRows, error: reportsError }, { data: auditEvents, error: auditError }] = await Promise.all([
    reportIds.length ? supabase.from("indicators").select("id,report_id,type,value").in("report_id", reportIds) : Promise.resolve({ data: [], error: null }),
    supabase.from("report_evidence").select("report_id,indicator_id,evidence_type,explanation,created_at").eq("campaign_id", id).order("created_at", { ascending: false }),
    reportIds.length ? supabase.from("reports").select("id,category,submitted_type,status,is_simulated,created_at").in("id", reportIds).order("created_at", { ascending: false }) : Promise.resolve({ data: [], error: null }),
    supabase.from("audit_events").select("id,action,note,previous_state,new_state,created_at").eq("entity_type", "campaign").eq("entity_id", id).order("created_at", { ascending: false }).limit(25),
  ]);
  if (indicatorError || evidenceError || reportsError || auditError) throw new Error("Could not load complete campaign evidence.");
  const indicatorById = new Map((indicators ?? []).map((item) => [item.id, item]));
  const evidenceWithIndicators = (evidence ?? []).map((item) => {
    const indicator = item.indicator_id ? indicatorById.get(item.indicator_id) : null;
    return {
      ...item,
      indicator: indicator ? displayIndicator(indicator.type, indicator.value) : "Exact " + item.evidence_type + " match",
    };
  });
  const uniqueIndicators = [...new Set(evidenceWithIndicators.map((item) => item.indicator))];
  return {
    id: campaign.id, name: campaign.name, category: campaign.category,
    reports: reportIds.length, confidence: campaign.confidence_label,
    updated: relativeTime(campaign.updated_at), indicators: uniqueIndicators,
    simulated: campaign.is_simulated, status: campaign.status, summary: redactPublicText(campaign.summary),
    evidence: evidenceWithIndicators,
    auditEvents: auditEvents ?? [],
    relatedReports: (reportRows ?? []).map((item) => ({
      id: item.id, title: titleFor(item.submitted_type, item.category),
      category: item.category, time: relativeTime(item.created_at),
      status: item.status, simulated: item.is_simulated,
    })),
  };
}

export async function getDashboardStats(): Promise<DashboardStats> {
  if (!configured()) {
    return {
      reports: demoReports.length,
      campaigns: demoCampaigns.length,
      indicators: demoCampaigns.reduce((total, item) => total + item.indicators.length, 0),
      review: demoReports.filter((item) => item.status === "Review").length,
    };
  }
  const supabase = getSupabaseAdmin();
  const [reports, campaigns, indicators, review] = await Promise.all([
    supabase.from("reports").select("id", { count: "exact", head: true }),
    supabase.from("campaigns").select("id", { count: "exact", head: true }).neq("status", "dismissed"),
    supabase.from("indicators").select("id", { count: "exact", head: true }),
    supabase.from("reports").select("id", { count: "exact", head: true }).eq("status", "review"),
  ]);
  if (reports.error || campaigns.error || indicators.error || review.error) {
    throw new Error("Could not load dashboard metrics from the intelligence database.");
  }
  return {
    reports: reports.count ?? 0,
    campaigns: campaigns.count ?? 0,
    indicators: indicators.count ?? 0,
    review: review.count ?? 0,
  };
}
