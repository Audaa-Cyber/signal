import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";
import { logOperationalEvent } from "@/lib/logger";
import { readBoundedJsonObject } from "@/lib/request-json";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const allowedActions = new Set(["review", "confirm", "dismiss"]);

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
    const { data, error } = await supabase.from("audit_events")
      .select("id,actor_id,action,previous_state,new_state,note,created_at")
      .eq("entity_type", "campaign").eq("entity_id", id)
      .order("created_at", { ascending: false }).limit(25);
    if (error) return NextResponse.json({ error: "Audit history could not be loaded." }, { status: 503 });
    return NextResponse.json({ events: data ?? [] }, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    logOperationalEvent("analyst_campaign_review_failed", "error", { code: "campaign_review_service_error", status: 503 });
    return NextResponse.json({ error: "The review service is temporarily unavailable." }, { status: 503 });
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const authorization = request.headers.get("authorization") ?? "";
  const token = authorization.startsWith("Bearer ")
    ? authorization.slice(7).trim()
    : "";

  if (!token) {
    return NextResponse.json({ error: "Analyst sign-in required." }, { status: 401 });
  }

  const parsed = await readBoundedJsonObject<{ action?: string; note?: string }>(request, 4096);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: parsed.status });
  }
  const payload = parsed.value;

  const action = typeof payload.action === "string" ? payload.action : "";
  const note = typeof payload.note === "string" ? payload.note.trim() : "";

  if (!allowedActions.has(action)) {
    return NextResponse.json({ error: "Choose a valid review action." }, { status: 400 });
  }
  if (note.length > 1000) {
    return NextResponse.json({ error: "Review notes must be 1,000 characters or fewer." }, { status: 400 });
  }

  try {
    const supabase = getSupabaseAdmin();
    const { data: authData, error: authError } = await supabase.auth.getUser(token);
    const user = authData.user;

    if (authError || !user) {
      return NextResponse.json({ error: "Your analyst session is invalid or expired." }, { status: 401 });
    }

    const { data: profile, error: profileError } = await supabase
      .from("analyst_profiles")
      .select("role")
      .eq("user_id", user.id)
      .maybeSingle();

    if (profileError) {
      return NextResponse.json({ error: "Analyst access could not be verified." }, { status: 503 });
    }
    if (!profile || !["analyst", "admin"].includes(profile.role)) {
      return NextResponse.json({ error: "This account does not have analyst permissions." }, { status: 403 });
    }

    const { id } = await params;
    const { data, error } = await supabase.rpc("review_campaign", {
      p_campaign_id: id,
      p_actor_id: user.id,
      p_action: action,
      p_note: note || null,
    });

    if (error) {
      if (error.message.includes("Campaign not found")) {
        return NextResponse.json({ error: "Campaign not found." }, { status: 404 });
      }
      if (error.message.includes("Simulated campaigns")) {
        return NextResponse.json({ error: "Demo campaigns cannot be moderated." }, { status: 409 });
      }
      if (error.message.includes("Analyst access")) {
        return NextResponse.json({ error: "Analyst permissions are required." }, { status: 403 });
      }
      return NextResponse.json({ error: "The review action could not be saved." }, { status: 500 });
    }

    return NextResponse.json({ result: data }, { status: 200 });
  } catch {
    return NextResponse.json({ error: "The review service is temporarily unavailable." }, { status: 503 });
  }
}
