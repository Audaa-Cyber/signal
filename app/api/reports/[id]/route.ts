import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";
import { logOperationalEvent } from "@/lib/logger";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function readReviewPayload(request: NextRequest): Promise<{ payload?: { action?: string; note?: string }; error?: string; status?: number }> {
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
      if (size > 4096) {
        await reader.cancel();
        return { status: 413, error: "Review request is too large." };
      }
      body += decoder.decode(value, { stream: true });
    }
    body += decoder.decode();
    const parsed: unknown = JSON.parse(body);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return { status: 400, error: "Request body must be a JSON object." };
    }
    return { payload: parsed as { action?: string; note?: string } };
  } catch {
    return { status: 400, error: "Invalid JSON body." };
  }
}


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
      .select("id,type,value,normalized_value,created_at")
      .eq("report_id", id).order("type", { ascending: true });
    if (indicatorError) return NextResponse.json({ error: "Report indicators could not be loaded." }, { status: 503 });

    const { data: auditEvents, error: auditError } = await supabase.from("audit_events")
      .select("id,actor_id,action,previous_state,new_state,note,created_at")
      .eq("entity_type", "report").eq("entity_id", id)
      .order("created_at", { ascending: false }).limit(25);
    if (auditError) return NextResponse.json({ error: "Report audit history could not be loaded." }, { status: 503 });

    return NextResponse.json({ report, indicators: indicators ?? [], auditEvents: auditEvents ?? [] }, { headers: { "Cache-Control": "private, no-store" } });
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

  const parsed = await readReviewPayload(request);
  if (!parsed.payload) {
    return NextResponse.json({ error: parsed.error ?? "Invalid JSON body." }, { status: parsed.status ?? 400 });
  }
  const payload = parsed.payload;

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
