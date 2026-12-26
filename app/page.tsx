import Link from "next/link";
import { Activity, Bell, ChevronRight, Crosshair, FileSearch, Fingerprint, Globe2, Layers3, Plus, Radio, ShieldAlert, ShieldCheck, Signal, Database } from "lucide-react";
import { CircuitFlash } from "@/components/circuit-flash";
import { ContourTide } from "@/components/contour-tide";
import { getCampaigns, getRecentReports, getDashboardStats } from "@/lib/server-data";

const nav = [
  { label: "Overview", href: "/", icon: Activity },
  { label: "Report threat", href: "/report", icon: Plus },
  { label: "Campaigns", href: "/campaigns", icon: Layers3 },
  { label: "Intelligence feed", href: "/feed", icon: Radio },
];


export default async function Dashboard() {
  const [campaigns, reports, metrics] = await Promise.all([getCampaigns(), getRecentReports(), getDashboardStats()]);
  const stats = [
    { label: "Reports analyzed", value: metrics.reports.toLocaleString(), change: "Total reports", icon: FileSearch },
    { label: "Possible campaigns", value: metrics.campaigns.toLocaleString(), change: "Unresolved clusters", icon: Crosshair },
    { label: "Indicators extracted", value: metrics.indicators.toLocaleString(), change: "Stored observables", icon: Fingerprint },
    { label: "Reports under review", value: metrics.review.toLocaleString(), change: "Needs attention", icon: ShieldAlert },
  ];
  const hasLiveData = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
  return (
    <div className="min-h-screen bg-[#080a0d]">
      <aside className="sidebar fixed inset-y-0 left-0 z-20 flex w-[238px] flex-col border-r border-white/[.07] bg-[#0a0c10] px-4 py-5">
        <Link href="/" className="mb-10 flex items-center gap-3 px-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-300/25 bg-slate-400/10 text-slate-200"><Signal size={19}/></div>
          <div><div className="text-[15px] font-semibold tracking-[.12em]">SIGNAL</div><div className="text-[9px] tracking-[.2em] text-slate-500">THREAT INTELLIGENCE</div></div>
        </Link>
        <div className="kicker mb-3 px-3">Workspace</div>
        <nav className="space-y-1">{nav.map(({label,href,icon:Icon},i)=><Link key={label} href={href} className={`sidebar-link ${i===0?"active":""}`}><Icon size={16}/>{label}{i===1&&<span className="ml-auto h-1.5 w-1.5 rounded-full bg-slate-300"/>}</Link>)}</nav>
        <div className="kicker mb-3 mt-9 px-3">Analysis</div>
        <div className="space-y-1"><Link href="/campaigns" className="sidebar-link"><Globe2 size={16}/>Network map</Link><Link href="/campaigns" className="sidebar-link"><Database size={16}/>Indicators</Link><Link href="/feed" className="sidebar-link"><ShieldCheck size={16}/>Security posture</Link></div>
        <div className="mt-auto rounded-xl border border-white/[.07] bg-white/[.025] p-3"><div className="mb-2 flex items-center gap-2 text-xs text-slate-300"><ShieldCheck size={14} className="text-slate-300"/> Data source</div><div className="text-[11px] text-slate-400">{hasLiveData ? "Supabase database" : "Local demo dataset"}</div><div className="mt-1 text-[10px] text-slate-600">{hasLiveData ? "Server-side read access" : "No live database configured"}</div></div>
        <div className="mt-5 border-t border-white/[.07] pt-4 text-[10px] text-slate-600">SIGNAL INTELLIGENCE NETWORK<br/>BUILD 0.1.0 · {hasLiveData ? "LIVE DATABASE" : "SIMULATED DATA"}</div>
      </aside>

      <main className="main-wrap ml-[238px] min-h-screen px-8 py-7">
        <header className="mb-8 flex items-center justify-between">
          <div><div className="kicker mb-2">Workspace / Overview</div><h1 className="text-2xl font-semibold tracking-tight">Threat overview</h1><p className="mt-1 text-sm text-slate-500">See what is happening across the network.</p></div>
          <div className="flex items-center gap-3"><div className="hidden items-center gap-2 rounded-full border border-white/[.08] px-3 py-2 text-[11px] text-slate-400 sm:flex"><span className={`h-1.5 w-1.5 rounded-full ${hasLiveData ? "bg-emerald-400" : "bg-slate-400"}`}/> {hasLiveData ? "Supabase connected" : "Demo mode"}</div><button aria-label="Notifications" className="rounded-xl border border-white/[.08] p-2.5 text-slate-400"><Bell size={16}/></button><Link href="/report" className="flex items-center gap-2 rounded-xl bg-[#dce9ff] px-4 py-2.5 text-xs font-semibold text-[#11151B] transition hover:bg-white"><Plus size={15}/> Report threat</Link></div>
        </header>

        <section className="mb-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{stats.map(({label,value,change,icon:Icon},i)=><div key={label} className="panel p-4"><div className="mb-5 flex items-center justify-between"><span className="text-xs text-slate-400">{label}</span><Icon size={16} className="text-slate-500"/></div><div className="flex items-end justify-between"><div className="metric-value text-[28px] font-semibold">{value}</div><span className={`text-[10px] ${i===3 && metrics.review > 0 ? "text-amber-300" : "text-slate-500"}`}>{change}</span></div></div>)}</section>

        <section className="panel relative mb-6 min-h-[290px] overflow-hidden">
          <CircuitFlash colors={["#D7DEE8", "#E8EDF4"]} backgroundColor="#0e1116" shape="rect" points={18} labels={4} rays={0.45} speed={0.7} interactive intro/>
          <div className="relative z-10 flex min-h-[290px] flex-col justify-between p-6 md:flex-row md:items-end">
            <div className="max-w-md"><div className="mb-3 flex items-center gap-2 text-[10px] font-semibold tracking-[.18em] text-slate-200"><span className="h-1.5 w-1.5 animate-pulse rounded-full bg-slate-300"/> LIVE THREAT LANDSCAPE</div><h2 className="text-3xl font-semibold leading-tight tracking-tight">One report is a clue.<br/><span className="text-slate-200">Connected reports reveal a pattern.</span></h2><p className="mt-3 max-w-sm text-xs leading-5 text-slate-400">Signal connects shared indicators across independent reports to surface possible coordinated campaigns.</p></div>
            <div className="mt-8 flex gap-7 md:mb-1"><div><div className="metric-value text-2xl font-semibold">{metrics.reports.toLocaleString()}</div><div className="mt-1 text-[10px] text-slate-500">Reports stored</div></div><div><div className="metric-value text-2xl font-semibold">{metrics.campaigns.toLocaleString()}</div><div className="mt-1 text-[10px] text-slate-500">Possible campaigns</div></div><div><div className="metric-value text-2xl font-semibold">{metrics.indicators.toLocaleString()}</div><div className="mt-1 text-[10px] text-slate-500">Indicators extracted</div></div></div>
          </div>
          <div className="absolute bottom-4 right-5 z-10 text-[9px] tracking-widest text-slate-500">{hasLiveData ? "LIVE INTELLIGENCE VIEW" : "SIMULATED VISUALIZATION"}</div>
        </section>

        <div className="grid gap-6 xl:grid-cols-[1.25fr_.75fr]">
          <section className="panel p-5"><div className="mb-5 flex items-center justify-between"><div><div className="kicker mb-1">Correlation engine</div><h3 className="text-sm font-semibold">Emerging campaigns</h3></div><Link href="/campaigns" className="flex items-center gap-1 text-xs text-slate-200 hover:text-white">View all <ChevronRight size={14}/></Link></div><div className="space-y-4">{campaigns.length === 0 ? <p className="rounded-lg border border-white/[.06] bg-white/[.02] p-4 text-xs text-slate-500">No possible campaigns yet. Reports need shared exact indicators before a cluster appears.</p> : campaigns.map((c)=><Link href={`/campaigns/${c.id}`} key={c.id} className="group flex items-center gap-4 border-b border-white/[.06] pb-4 last:border-0 last:pb-0"><div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-300/15 bg-slate-300/[.07] text-slate-200"><Crosshair size={17}/></div><div className="min-w-0 flex-1"><div className="truncate text-sm font-medium group-hover:text-slate-200">{c.name}</div><div className="mt-1 text-[11px] text-slate-500">{c.category} · {c.reports} connected reports</div></div><div className="hidden text-right sm:block"><div className="text-[10px] text-slate-300">{c.confidence}</div><div className="mt-1 text-[10px] text-slate-600">Updated {c.updated} · {c.simulated ? "Simulated" : "Live"}</div></div><ChevronRight size={15} className="text-slate-600"/></Link>)}</div></section>

          <section className="panel p-5"><div className="mb-5 flex items-center justify-between"><div><div className="kicker mb-1">Platform security</div><h3 className="text-sm font-semibold">Trust and integrity</h3></div><ShieldCheck size={17} className="text-emerald-300"/></div><div className="space-y-4">{[{name:"Input validation",status:"Implemented"},{name:"Submission rate limits",status:"DB setup pending"},{name:"Sensitive data handling",status:"Analyst review required"},{name:"Campaign evidence checks",status:"Implemented"}].map((x)=><div key={x.name} className="flex items-center justify-between border-b border-white/[.06] pb-3 last:border-0"><span className="text-xs text-slate-300">{x.name}</span><span className="flex items-center gap-1.5 text-[10px] text-emerald-300"><span className="h-1.5 w-1.5 rounded-full bg-emerald-400"/>{x.status}</span></div>)}</div><div className="mt-2 rounded-lg bg-white/[.035] p-3 text-[10px] leading-4 text-slate-500">Implementation indicators only. Database migration, production monitoring, proxy validation, and live moderation verification remain pending.</div></section>
        </div>

        <section className="panel mt-6 p-5"><div className="mb-4 flex items-center justify-between"><div><div className="kicker mb-1">Incoming intelligence</div><h3 className="text-sm font-semibold">Recent reports</h3></div><Link href="/feed" className="text-xs text-slate-200">Open intelligence feed →</Link></div><div className="overflow-x-auto"><table className="w-full min-w-[600px] text-left"><thead className="text-[10px] uppercase tracking-wider text-slate-600"><tr><th className="pb-3 font-medium">Report</th><th className="pb-3 font-medium">Category</th><th className="pb-3 font-medium">Status</th><th className="pb-3 text-right font-medium">ID</th></tr></thead><tbody>{reports.length === 0 ? <tr><td colSpan={4} className="py-8 text-center text-xs text-slate-500">No reports received yet. <Link href="/report" className="text-slate-200 underline underline-offset-4">Submit the first report</Link>.</td></tr> : reports.slice(0,4).map(r=><tr key={r.id} className="border-t border-white/[.055]"><td className="py-3 pr-4"><div className="text-xs text-slate-200">{r.title}</div><div className="mt-1 text-[10px] text-slate-600">{r.source} · {r.time} · {r.simulated ? "Simulated" : "Live"}</div></td><td className="py-3 text-xs text-slate-400">{r.category}</td><td className="py-3"><span className={`rounded-full px-2 py-1 text-[10px] ${r.status==="Correlated"?"bg-emerald-400/10 text-emerald-300":r.status==="Review"?"bg-amber-400/10 text-amber-300":"bg-slate-400/10 text-slate-200"}`}>{r.status}</span></td><td className="py-3 text-right font-mono text-[10px] text-slate-500">{r.id}</td></tr>)}</tbody></table></div></section>
        <section className="relative mt-10 h-[220px] overflow-hidden rounded-2xl border border-white/[.07] bg-[#090b0f]"><ContourTide className="absolute inset-0 h-full w-full" backgroundColor="transparent" density={0.72} speed={0.62} /><div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#080a0d] via-[#080a0d]/35 to-transparent"/><div className="absolute bottom-5 left-6 z-10"><div className="kicker mb-1 text-slate-400">Signal / Connected intelligence</div><div className="text-sm font-medium tracking-wide text-slate-200">See the pattern. Stop the spread.</div></div></section>
        <footer className="mt-6 flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-600"><span>Signal is an evidence-led intelligence prototype. Campaign associations are not proof of common ownership.</span><span>© 2026 SIGNAL</span></footer>
      </main>
    </div>
  );
}