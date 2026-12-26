export default function Loading() {
  return <main className="min-h-screen bg-[#080a0d] px-6 py-10 text-slate-100">
    <div className="mx-auto max-w-5xl animate-pulse">
      <div className="h-3 w-24 rounded bg-white/10"/>
      <div className="mt-5 h-8 w-64 rounded bg-white/10"/>
      <div className="mt-3 h-3 w-96 max-w-full rounded bg-white/[.06]"/>
      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        {[0,1,2].map((item)=><div key={item} className="h-28 rounded-2xl border border-white/[.06] bg-white/[.025]"/> )}
      </div>
      <div className="mt-6 h-64 rounded-2xl border border-white/[.06] bg-white/[.025]"/>
      <p className="mt-4 text-xs text-slate-600">Loading Signal intelligence…</p>
    </div>
  </main>;
}
