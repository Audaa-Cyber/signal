"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { Session } from "@supabase/supabase-js";
import { Eye, EyeOff, FileSearch, ShieldCheck } from "lucide-react";
import { getSupabaseBrowser } from "@/lib/supabase-browser";

type ReportDetail = {
  id: string;
  content: string;
  category: string;
  submitted_type: string;
  submitted_url: string | null;
  status: string;
  is_simulated: boolean;
  created_at: string;
};
type ReportIndicator = { id: string; type: string; value: string; normalized_value: string; verification_status: "extracted" | "confirmed" | "rejected"; verified_at: string | null };
type ReportAuditEvent = { id: string; action: string; entity_type: string; note: string | null; created_at: string; previous_state: Record<string, unknown>; new_state: Record<string, unknown> };

export function AnalystReportViewer({ reportId }: { reportId: string }) {
  const [session, setSession] = useState<Session | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [loading, setLoading] = useState(false);
  const [authorized, setAuthorized] = useState<boolean | null>(null);
  const [report, setReport] = useState<ReportDetail | null>(null);
  const [indicators, setIndicators] = useState<ReportIndicator[]>([]);
  const [auditEvents, setAuditEvents] = useState<ReportAuditEvent[]>([]);
  const [reviewNote, setReviewNote] = useState("");
  const [reviewBusy, setReviewBusy] = useState(false);
  const [reviewMessage, setReviewMessage] = useState("");
  const [indicatorNote, setIndicatorNote] = useState("");
  const [indicatorBusyId, setIndicatorBusyId] = useState<string | null>(null);
  const [indicatorMessage, setIndicatorMessage] = useState("");
  const [showSensitive, setShowSensitive] = useState(false);
  const [error, setError] = useState("");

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

  useEffect(() => {
    if (!session?.access_token) return;
    let active = true;
    setLoading(true);
    setAuthorized(null);
    setError("");
    fetch("/api/reports/" + reportId, {
      cache: "no-store",
      headers: { Authorization: "Bearer " + session.access_token },
    }).then(async (response) => {
      const body = await response.json();
      if (response.status === 403) {
        if (active) setAuthorized(false);
        return;
      }
      if (!response.ok) throw new Error(body.error ?? "Report details could not be loaded.");
      if (active) {
        setAuthorized(true);
        setReport(body.report);
        setIndicators(body.indicators ?? []);
        setAuditEvents(body.auditEvents ?? []);
      }
    }).catch((caught) => {
      if (active) setError(caught instanceof Error ? caught.message : "Report details could not be loaded.");
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [session?.access_token, reportId]);

  async function submitReviewAction(action: "review" | "request_evidence" | "dismiss") {
    if (!session?.access_token || reviewBusy) return;
    setReviewBusy(true);
    setReviewMessage("");
    try {
      const response = await fetch("/api/reports/" + reportId, {
        method: "POST",
        cache: "no-store",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + session.access_token },
        body: JSON.stringify({ action, note: reviewNote }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? "The review action could not be saved.");
      setReviewMessage("Review action recorded.");
      setReviewNote("");
      const refreshed = await fetch("/api/reports/" + reportId, {
        cache: "no-store",
        headers: { Authorization: "Bearer " + session.access_token },
      });
      const latest = await refreshed.json();
      if (refreshed.ok) {
        setReport(latest.report);
        setAuditEvents(latest.auditEvents ?? []);
      }
    } catch (caught) {
      setReviewMessage(caught instanceof Error ? caught.message : "The review action could not be saved.");
    } finally {
      setReviewBusy(false);
    }
  }

  async function reviewIndicator(indicatorId: string, action: "confirm_indicator" | "reject_indicator") {
    if (!session?.access_token || indicatorBusyId || report?.is_simulated) return;
    setIndicatorBusyId(indicatorId);
    setIndicatorMessage("");
    try {
      const response = await fetch("/api/indicators/" + indicatorId + "/review", {
        method: "POST",
        cache: "no-store",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + session.access_token },
        body: JSON.stringify({ action, note: indicatorNote }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? "Indicator review could not be saved.");
      const refreshed = await fetch("/api/reports/" + reportId, {
        cache: "no-store",
        headers: { Authorization: "Bearer " + session.access_token },
      });
      const latest = await refreshed.json();
      if (!refreshed.ok) throw new Error(latest.error ?? "Updated indicator status could not be loaded.");
      setIndicators(latest.indicators ?? []);
      setAuditEvents(latest.auditEvents ?? []);
      setIndicatorNote("");
      setIndicatorMessage(action === "confirm_indicator" ? "Indicator confirmed." : "Indicator marked as rejected.");
    } catch (caught) {
      setIndicatorMessage(caught instanceof Error ? caught.message : "Indicator review could not be saved.");
    } finally {
      setIndicatorBusyId(null);
    }
  }

  return <section className="space-y-5">
    {authLoading ? <div className="panel p-6 text-sm text-slate-500">Checking analyst session...</div>
      : !session ? <div className="panel p-6"><div className="mb-3 flex items-center gap-2 text-slate-200"><ShieldCheck size={16}/><h2 className="text-sm font-semibold">Restricted report evidence</h2></div><p className="text-xs leading-5 text-slate-500">The original submission and its indicators are visible only to approved analysts.</p><Link href="/analyst/login" className="mt-4 inline-flex rounded-lg border border-slate-200/15 px-3 py-2 text-xs text-slate-200 hover:bg-white/[.05]">Analyst sign in</Link></div>
      : loading || (authorized === null && !error) ? <div className="panel p-6 text-sm text-slate-500">Verifying permissions and loading report...</div>
      : error && authorized === null ? <div className="panel p-6 text-sm text-rose-200">{error}</div>
      : !authorized ? <div className="panel p-6 text-sm text-amber-100/80">This account is signed in but has not been approved for analyst access.</div>
      : report ? <>
        <div className="panel p-5">
          <div className="mb-4 flex items-center gap-2"><FileSearch size={16} className="text-slate-200"/><h2 className="text-sm font-semibold">Original submission</h2></div>
          <div className="mb-4 flex flex-wrap gap-2 text-[10px] text-slate-500"><span>{report.category}</span><span>·</span><span>{report.submitted_type}</span><span>·</span><span>{new Date(report.created_at).toLocaleString()}</span><span>·</span><span>{report.status}</span></div>
          <pre className="whitespace-pre-wrap break-words rounded-xl border border-white/[.07] bg-black/20 p-4 font-sans text-xs leading-6 text-slate-200">{report.content}</pre>
          {report.submitted_url && <div className="mt-4"><div className="kicker mb-2">Submitted URL (not fetched)</div><code className="break-all text-xs text-slate-300">{report.submitted_url}</code></div>}
          {report.is_simulated && <p className="mt-4 text-[10px] text-amber-200">This is a simulated record.</p>}
        </div>
        <div className="panel p-5">
          <div className="mb-3"><h2 className="text-sm font-semibold">Analyst review</h2><p className="mt-1 text-[10px] text-slate-500">Actions are recorded in the append-only audit history.</p></div>
          {report.status === "dismissed" ? <p className="text-xs text-slate-500">This report was dismissed and is read-only.</p> : !report.is_simulated ? <>
            <textarea value={reviewNote} onChange={(event)=>setReviewNote(event.target.value)} maxLength={1000} rows={2} placeholder="Optional review note. Describe requested evidence when using that action." className="w-full resize-y rounded-lg border border-white/10 bg-black/20 p-3 text-xs text-slate-200 outline-none placeholder:text-slate-600 focus:border-slate-300/30"/>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" disabled={reviewBusy} onClick={()=>submitReviewAction("review")} className="rounded-lg border border-white/10 px-3 py-2 text-[10px] text-slate-200 disabled:opacity-40">Start review</button>
              <button type="button" disabled={reviewBusy || reviewNote.trim().length < 5} onClick={()=>submitReviewAction("request_evidence")} className="rounded-lg border border-white/10 px-3 py-2 text-[10px] text-slate-200 disabled:opacity-40">Request evidence</button>
              <button type="button" disabled={reviewBusy} onClick={()=>submitReviewAction("dismiss")} className="rounded-lg border border-rose-300/20 px-3 py-2 text-[10px] text-rose-200 disabled:opacity-40">Dismiss report</button>
            </div>
          </> : <p className="text-xs text-slate-500">Simulated reports cannot be moderated.</p>}
          {reviewMessage && <p role="status" className="mt-3 text-xs text-slate-400">{reviewMessage}</p>}
          <div className="mt-5 border-t border-white/[.06] pt-4"><div className="kicker mb-3">Report audit timeline</div>
            {auditEvents.length ? <div className="space-y-3">{auditEvents.map((event)=><div key={event.id} className="border-l border-white/10 pl-3"><div className="text-xs text-slate-200">{event.action.replaceAll("_"," ")}</div><div className="mt-1 text-[10px] text-slate-500">{new Date(event.created_at).toLocaleString()}</div>{event.note && <p className="mt-1 text-xs text-slate-400">{event.note}</p>}</div>)}</div> : <p className="text-xs text-slate-600">No moderation actions recorded yet.</p>}
          </div>
        </div>
        <div className="panel p-5">
          <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-sm font-semibold">Extracted indicators</h2><p className="mt-1 text-[10px] text-slate-500">{indicators.length} indicators · {indicators.filter((item)=>item.verification_status === "confirmed").length} confirmed · {indicators.filter((item)=>item.verification_status === "rejected").length} rejected</p></div><button type="button" onClick={()=>setShowSensitive((value)=>!value)} className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 px-3 py-2 text-[10px] text-slate-300 hover:bg-white/[.04]">{showSensitive ? <EyeOff size={12}/> : <Eye size={12}/>} {showSensitive ? "Mask sensitive values" : "Reveal sensitive values"}</button></div>
          {!report.is_simulated && report.status !== "dismissed" && <div className="mt-4"><textarea value={indicatorNote} onChange={(event)=>setIndicatorNote(event.target.value)} maxLength={1000} rows={2} placeholder="Optional note for indicator verification..." className="w-full resize-y rounded-lg border border-white/[.08] bg-black/20 p-3 text-xs text-slate-200 outline-none placeholder:text-slate-600 focus:border-slate-300/30"/></div>}
          <div className="mt-4 space-y-2">{indicators.length ? indicators.map((item)=><div key={item.id} className="rounded-lg border border-white/[.06] bg-white/[.02] px-3 py-3"><div className="flex flex-wrap items-center justify-between gap-3"><span className="text-[10px] uppercase tracking-wider text-slate-500">{item.type}</span><span className={`rounded-md px-2 py-1 text-[9px] uppercase tracking-wider ${item.verification_status === "confirmed" ? "bg-emerald-300/10 text-emerald-200" : item.verification_status === "rejected" ? "bg-rose-300/10 text-rose-200" : "bg-white/[.06] text-slate-400"}`}>{item.verification_status ?? "extracted"}</span></div><code className="mt-2 block break-all text-xs text-slate-200">{!showSensitive && (item.type === "phone" || item.type === "payment") ? "•••••" + item.value.slice(-3) : item.value}</code>{!report.is_simulated && report.status !== "dismissed" && <div className="mt-3 flex flex-wrap gap-2"><button type="button" disabled={indicatorBusyId !== null} onClick={()=>reviewIndicator(item.id,"confirm_indicator")} className="rounded-md border border-white/10 px-2.5 py-1.5 text-[9px] text-slate-200 disabled:opacity-40">{indicatorBusyId === item.id ? "Saving..." : "Confirm"}</button><button type="button" disabled={indicatorBusyId !== null} onClick={()=>reviewIndicator(item.id,"reject_indicator")} className="rounded-md border border-rose-300/15 px-2.5 py-1.5 text-[9px] text-rose-200 disabled:opacity-40">Reject</button></div>}</div>) : <p className="text-xs text-slate-500">No indicators were extracted from this report.</p>}</div>
          {report.status === "dismissed" && <p className="mt-3 text-xs text-slate-500">This report was dismissed. Its indicators are read-only.</p>}
          {indicatorMessage && <p role="status" className="mt-3 text-xs text-slate-400">{indicatorMessage}</p>}
        </div>
      </> : <div className="panel p-6 text-sm text-slate-500">No report data is available.</div>}
    {error && <p role="alert" className="rounded-lg border border-rose-300/15 bg-rose-300/[.05] p-3 text-xs text-rose-200">{error}</p>}
  </section>;
}
