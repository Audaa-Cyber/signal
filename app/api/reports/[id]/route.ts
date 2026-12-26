import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";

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
      .select("id,type,value,normalized_value,created_at")
      .eq("report_id", id).order("type", { ascending: true });
    if (indicatorError) return NextResponse.json({ error: "Report indicators could not be loaded." }, { status: 503 });

    return NextResponse.json({ report, indicators: indicators ?? [] }, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return NextResponse.json({ error: "The analyst report service is temporarily unavailable." }, { status: 503 });
  }
}
