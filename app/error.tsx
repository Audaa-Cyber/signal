"use client";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <main className="flex min-h-screen items-center justify-center bg-[#080a0d] px-6 py-10 text-slate-100">
    <section className="w-full max-w-lg rounded-2xl border border-white/10 bg-white/[.025] p-6">
      <p className="text-[10px] uppercase tracking-[.2em] text-slate-500">Signal / Service status</p>
      <h1 className="mt-3 text-xl font-semibold">This view could not be loaded</h1>
      <p className="mt-2 text-sm leading-6 text-slate-400">The intelligence service may be unavailable or its database configuration may need attention. No report content is shown in this error state.</p>
      {error.digest && <p className="mt-3 font-mono text-[10px] text-slate-600">Reference: {error.digest}</p>}
      <button type="button" onClick={()=>reset()} className="mt-5 rounded-lg border border-white/15 px-4 py-2 text-xs text-slate-200 hover:bg-white/[.05]">Try again</button>
    </section>
  </main>;
}
