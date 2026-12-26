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
type ReportIndicator = { id: string; type: string; value: string; normalized_value: string };

export function AnalystReportViewer({ reportId }: { reportId: string }) {
  const [session, setSession] = useState<Session | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [loading, setLoading] = useState(false);
  const [authorized, setAuthorized] = useState<boolean | null>(null);
  const [report, setReport] = useState<ReportDetail | null>(null);
  const [indicators, setIndicators] = useState<ReportIndicator[]>([]);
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
      }
    }).catch((caught) => {
      if (active) setError(caught instanceof Error ? caught.message : "Report details could not be loaded.");
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [session?.access_token, reportId]);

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
          <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-sm font-semibold">Extracted indicators</h2><p className="mt-1 text-[10px] text-slate-500">{indicators.length} indicators · extraction is unverified</p></div><button type="button" onClick={()=>setShowSensitive((value)=>!value)} className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 px-3 py-2 text-[10px] text-slate-300 hover:bg-white/[.04]">{showSensitive ? <EyeOff size={12}/> : <Eye size={12}/>} {showSensitive ? "Mask sensitive values" : "Reveal sensitive values"}</button></div>
          <div className="mt-4 space-y-2">{indicators.length ? indicators.map((item)=><div key={item.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-white/[.06] bg-white/[.02] px-3 py-2"><span className="text-[10px] uppercase tracking-wider text-slate-500">{item.type}</span><code className="break-all text-xs text-slate-200">{!showSensitive && (item.type === "phone" || item.type === "payment") ? "•••••" + item.value.slice(-3) : item.value}</code></div>) : <p className="text-xs text-slate-500">No indicators were extracted from this report.</p>}</div>
        </div>
      </> : <div className="panel p-6 text-sm text-slate-500">No report data is available.</div>}
    {error && <p role="alert" className="rounded-lg border border-rose-300/15 bg-rose-300/[.05] p-3 text-xs text-rose-200">{error}</p>}
  </section>;
}
