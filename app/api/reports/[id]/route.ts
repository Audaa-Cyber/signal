import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";
import { logOperationalEvent } from "@/lib/logger";
import { readBoundedJsonObject } from "@/lib/request-json";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const authorization = request.headers.get("authorization") ?? "";
  const token = authorization.startsWith("Bearer ") ? authorization.slice(7).trim() : "";
  if (!token) return NextResponse.json({ error: "Analyst sign-in required." }, { status: 401 });

  try {
    const supabase = getSupabaseAdmin();
    const { data: authData, error: authError } = await supabase.auth.getUser(token);
    const user = authData.user;
    if (authError || !user) return NextResponse.json({ error: "Your analyst session is invalid or expired." }, { status: 401 });

    const { data: profile, error: profileError } = await supabase
      .from("analyst_profiles").select("role").eq("user_id", user.id).maybeSingle();
    if (profileError) return NextResponse.json({ error: "Analyst access could not be verified." }, { status: 503 });
    if (!profile || !["analyst", "admin"].includes(profile.role)) {
      return NextResponse.json({ error: "This account does not have analyst permissions." }, { status: 403 });
    }

    const { id } = await params;
    const { data: report, error: reportError } = await supabase.from("reports")
      .select("id,content,category,submitted_type,submitted_url,status,is_simulated,created_at")
      .eq("id", id).maybeSingle();
    if (reportError) return NextResponse.json({ error: "Report details could not be loaded." }, { status: 503 });
    if (!report) return NextResponse.json({ error: "Report not found." }, { status: 404 });

    const { data: indicators, error: indicatorError } = await supabase.from("indicators")
      .select("id,type,value,normalized_value,created_at,verification_status,verified_by,verified_at")
      .eq("report_id", id).order("type", { ascending: true });
    if (indicatorError) return NextResponse.json({ error: "Report indicators could not be loaded." }, { status: 503 });

    const indicatorIds = (indicators ?? []).map((indicator) => indicator.id);
    const [{ data: reportEvents, error: reportAuditError }, { data: indicatorEvents, error: indicatorAuditError }] = await Promise.all([
      supabase.from("audit_events").select("id,actor_id,entity_type,action,previous_state,new_state,note,created_at")
        .eq("entity_type", "report").eq("entity_id", id),
      indicatorIds.length
        ? supabase.from("audit_events").select("id,actor_id,entity_type,action,previous_state,new_state,note,created_at")
          .eq("entity_type", "indicator").in("entity_id", indicatorIds)
        : Promise.resolve({ data: [], error: null }),
    ]);
    if (reportAuditError || indicatorAuditError) return NextResponse.json({ error: "Report audit history could not be loaded." }, { status: 503 });
    const auditEvents = [...(reportEvents ?? []), ...(indicatorEvents ?? [])]
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
      .slice(0, 50);

    return NextResponse.json({ report, indicators: indicators ?? [], auditEvents }, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    logOperationalEvent("analyst_report_read_failed", "error", { code: "report_read_service_error", status: 503 });
    return NextResponse.json({ error: "The analyst report service is temporarily unavailable." }, { status: 503 });
  }
}


export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const authorization = request.headers.get("authorization") ?? "";
  const token = authorization.startsWith("Bearer ") ? authorization.slice(7).trim() : "";
  if (!token) return NextResponse.json({ error: "Analyst sign-in required." }, { status: 401 });

  const parsed = await readBoundedJsonObject<{ action?: string; note?: string }>(request, 4096);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: parsed.status });
  }
  const payload = parsed.value;

  const action = typeof payload.action === "string" ? payload.action : "";
  const note = typeof payload.note === "string" ? payload.note.trim() : "";
  if (!["review", "request_evidence", "dismiss"].includes(action)) {
    return NextResponse.json({ error: "Choose a valid report review action." }, { status: 400 });
  }
  if (note.length > 1000 || (action === "request_evidence" && note.length < 5)) {
    return NextResponse.json({ error: action === "request_evidence" ? "Describe the additional evidence needed (at least 5 characters)." : "Review notes must be 1,000 characters or fewer." }, { status: 400 });
  }

  try {
    const supabase = getSupabaseAdmin();
    const { data: authData, error: authError } = await supabase.auth.getUser(token);
    const user = authData.user;
    if (authError || !user) return NextResponse.json({ error: "Your analyst session is invalid or expired." }, { status: 401 });

    const { data: profile, error: profileError } = await supabase
      .from("analyst_profiles").select("role").eq("user_id", user.id).maybeSingle();
    if (profileError) return NextResponse.json({ error: "Analyst access could not be verified." }, { status: 503 });
    if (!profile || !["analyst", "admin"].includes(profile.role)) {
      return NextResponse.json({ error: "This account does not have analyst permissions." }, { status: 403 });
    }

    const { id } = await params;
    const { data, error } = await supabase.rpc("review_report", {
      p_report_id: id,
      p_actor_id: user.id,
      p_action: action,
      p_note: note || null,
    });
    if (error) {
      if (error.message.includes("Report not found")) return NextResponse.json({ error: "Report not found." }, { status: 404 });
      if (error.message.includes("Simulated reports")) return NextResponse.json({ error: "Demo reports cannot be moderated." }, { status: 409 });
      if (error.message.includes("Dismissed reports")) return NextResponse.json({ error: "Dismissed reports cannot be changed." }, { status: 409 });
      if (error.message.includes("Analyst access")) return NextResponse.json({ error: "Analyst permissions are required." }, { status: 403 });
      return NextResponse.json({ error: "The report review action could not be saved." }, { status: 500 });
    }

    return NextResponse.json({ result: data }, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    logOperationalEvent("analyst_report_review_failed", "error", { code: "report_review_service_error", status: 503 });
    return NextResponse.json({ error: "The report review service is temporarily unavailable." }, { status: 503 });
  }
}
