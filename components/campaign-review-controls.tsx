"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { Session } from "@supabase/supabase-js";
import { Check, Clock3, LogOut, ShieldCheck, X } from "lucide-react";
import { getSupabaseBrowser } from "@/lib/supabase-browser";

type Action = "review" | "confirm" | "dismiss";

export function CampaignReviewControls({
  campaignId,
  status,
  simulated,
}: {
  campaignId: string;
  status: string;
  simulated: boolean;
}) {
  const router = useRouter();
  const [session, setSession] = useState<Session | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [action, setAction] = useState<Action | null>(null);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    let active = true;
    try {
      const supabase = getSupabaseBrowser();
      supabase.auth.getSession().then(({ data }) => {
        if (active) {
          setSession(data.session);
          setAuthLoading(false);
        }
      });
      const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
        if (active) setSession(nextSession);
      });
      return () => {
        active = false;
        listener.subscription.unsubscribe();
      };
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Analyst authentication is unavailable.");
      setAuthLoading(false);
      return () => { active = false; };
    }
  }, []);

  async function submit(nextAction: Action) {
    if (!session?.access_token || action) return;
    setAction(nextAction);
    setError("");
    setSuccess("");
    try {
      const response = await fetch(`/api/campaigns/${campaignId}/review`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ action: nextAction, note }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? "Review action failed.");
      setSuccess(nextAction === "review" ? "Campaign moved to analyst review." : nextAction === "confirm" ? "Campaign marked as analyst reviewed." : "Campaign dismissed.");
      setNote("");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Review action failed.");
    } finally {
      setAction(null);
    }
  }

  async function signOut() {
    try {
      await getSupabaseBrowser().auth.signOut();
      setSession(null);
      setSuccess("Signed out.");
    } catch {
      setError("Could not sign out. Try again.");
    }
  }

  return <section className="panel mt-6 p-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <div className="mb-1 flex items-center gap-2"><ShieldCheck size={15} className="text-slate-200"/><h2 className="text-sm font-semibold">Analyst review</h2></div>
        <p className="text-[11px] leading-5 text-slate-500">Review actions are restricted to approved analyst accounts and recorded in the audit history.</p>
      </div>
      {session && <button type="button" onClick={signOut} className="inline-flex items-center gap-1.5 text-[10px] text-slate-500 hover:text-white"><LogOut size={12}/> Sign out</button>}
    </div>

    {simulated ? <p className="mt-4 rounded-lg border border-amber-300/15 bg-amber-300/[.04] p-3 text-xs text-amber-100/80">Demo campaigns are illustrative and cannot be moderated.</p>
      : authLoading ? <p className="mt-4 text-xs text-slate-500">Checking analyst session...</p>
      : !session ? <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-white/[.07] bg-white/[.02] p-3"><span className="text-xs text-slate-400">Sign in with an approved analyst account to review this campaign.</span><Link href="/analyst/login" className="rounded-lg border border-slate-200/15 px-3 py-2 text-[10px] text-slate-200 hover:bg-white/[.05]">Analyst sign in</Link></div>
      : <div className="mt-4">
        <label className="block"><span className="mb-2 block text-[10px] uppercase tracking-wider text-slate-500">Review note (optional)</span><textarea value={note} onChange={(event)=>setNote(event.target.value)} maxLength={1000} rows={2} placeholder="Record the reason for this decision..." className="w-full resize-y rounded-lg border border-white/[.08] bg-white/[.025] px-3 py-2 text-xs text-slate-200 outline-none focus:border-slate-300/30"/></label>
        {status === "dismissed" ? <p className="text-xs text-slate-500">This campaign has been dismissed. It cannot be reopened through this review flow.</p> : null}
        <div className="mt-3 flex flex-wrap gap-2">
          {status !== "dismissed" && status !== "under_review" && status !== "confirmed" && <button type="button" disabled={Boolean(action)} onClick={()=>submit("review")} className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 px-3 py-2 text-[10px] text-slate-200 hover:bg-white/[.05] disabled:opacity-40"><Clock3 size={12}/>{action === "review" ? "Saving..." : "Start review"}</button>}
          {status !== "dismissed" && status !== "confirmed" && <button type="button" disabled={Boolean(action)} onClick={()=>submit("confirm")} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200/20 bg-slate-200/[.08] px-3 py-2 text-[10px] text-slate-100 hover:bg-slate-200/[.13] disabled:opacity-40"><Check size={12}/>{action === "confirm" ? "Saving..." : "Confirm finding"}</button>}
          {status !== "dismissed" && <button type="button" disabled={Boolean(action)} onClick={()=>submit("dismiss")} className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300/15 px-3 py-2 text-[10px] text-rose-200 hover:bg-rose-300/[.05] disabled:opacity-40"><X size={12}/>{action === "dismiss" ? "Saving..." : "Dismiss campaign"}</button>}
        </div>
      </div>}
    {success && <p role="status" className="mt-3 text-xs text-emerald-200">{success}</p>}
    {error && <p role="alert" className="mt-3 text-xs text-rose-200">{error}</p>}
  </section>;
}
