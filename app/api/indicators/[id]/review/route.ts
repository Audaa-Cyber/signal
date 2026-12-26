import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";
import { logOperationalEvent } from "@/lib/logger";
import { readBoundedJsonObject } from "@/lib/request-json";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const authorization = request.headers.get("authorization") ?? "";
  const token = authorization.startsWith("Bearer ") ? authorization.slice(7).trim() : "";
  if (!token) return NextResponse.json({ error: "Analyst sign-in required." }, { status: 401 });

  const parsed = await readBoundedJsonObject<{ action?: string; note?: string }>(request, 4096);
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: parsed.status });

  const action = parsed.value.action;
  const note = typeof parsed.value.note === "string" ? parsed.value.note.trim() : "";
  if (action !== "confirm_indicator" && action !== "reject_indicator") {
    return NextResponse.json({ error: "Choose confirm or reject for this indicator." }, { status: 400 });
  }
  if (note.length > 1000) {
    return NextResponse.json({ error: "Review notes must be 1,000 characters or fewer." }, { status: 400 });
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
    const { data, error } = await supabase.rpc("review_indicator", {
      p_indicator_id: id,
      p_actor_id: user.id,
      p_action: action,
      p_note: note || null,
    });
    if (error) {
      if (error.message.includes("Indicator not found")) return NextResponse.json({ error: "Indicator not found." }, { status: 404 });
      if (error.message.includes("Analyst access")) return NextResponse.json({ error: "Analyst permissions are required." }, { status: 403 });
      if (error.message.includes("Simulated indicators") || error.message.includes("Dismissed report indicators")) {
        return NextResponse.json({ error: "Indicators from simulated or dismissed reports cannot be changed." }, { status: 409 });
      }
      return NextResponse.json({ error: "The indicator review action could not be saved." }, { status: 500 });
    }

    return NextResponse.json({ result: data }, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    logOperationalEvent("analyst_indicator_review_failed", "error", { code: "indicator_review_service_error", status: 503 });
    return NextResponse.json({ error: "The indicator review service is temporarily unavailable." }, { status: 503 });
  }
}
