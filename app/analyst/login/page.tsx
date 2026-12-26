"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { getSupabaseBrowser } from "@/lib/supabase-browser";

export default function AnalystLoginPage() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    setLoading(true);

    try {
      const supabase = getSupabaseBrowser();
      const { error: authError } = await supabase.auth.signInWithOtp({
        email: email.trim(),
        options: { emailRedirectTo: `${window.location.origin}/campaigns` },
      });
      if (authError) throw authError;
      setMessage("If this address is eligible, a secure sign-in link is on its way.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not send the sign-in link.");
    } finally {
      setLoading(false);
    }
  }

  return <main className="min-h-screen bg-[#080a0d] px-6 py-10 text-slate-100">
    <div className="mx-auto max-w-md">
      <Link href="/campaigns" className="mb-12 inline-flex items-center gap-2 text-xs text-slate-400 hover:text-white"><ArrowLeft size={14}/> Back to investigations</Link>
      <div className="panel p-7">
        <div className="mb-6 flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200/15 bg-slate-200/[.06] text-slate-200"><ShieldCheck size={19}/></div>
        <div className="kicker mb-2">Restricted access</div>
        <h1 className="text-2xl font-semibold tracking-tight">Analyst sign in</h1>
        <p className="mt-2 text-sm leading-6 text-slate-400">Sign in with your approved analyst email. Campaign review permissions are assigned separately by a Signal administrator.</p>
        <form onSubmit={submit} className="mt-7 space-y-4">
          <label className="block"><span className="mb-2 block text-xs text-slate-400">Work email</span><input type="email" required autoComplete="email" value={email} onChange={(event)=>setEmail(event.target.value)} placeholder="analyst@example.com" className="w-full rounded-xl border border-white/10 bg-white/[.03] px-4 py-3 text-sm outline-none transition focus:border-slate-300/40"/></label>
          <button type="submit" disabled={loading} className="w-full rounded-xl bg-slate-100 px-4 py-3 text-sm font-semibold text-slate-950 transition hover:bg-white disabled:opacity-50">{loading ? "Sending link..." : "Send secure sign-in link"}</button>
        </form>
        {message && <p role="status" className="mt-4 rounded-lg border border-slate-300/15 bg-slate-300/[.05] p-3 text-xs leading-5 text-slate-300">{message}</p>}
        {error && <p role="alert" className="mt-4 rounded-lg border border-rose-300/15 bg-rose-300/[.05] p-3 text-xs leading-5 text-rose-200">{error}</p>}
        <p className="mt-6 text-[10px] leading-5 text-slate-600">Receiving a sign-in link does not automatically grant analyst permissions.</p>
      </div>
    </div>
  </main>;
}
