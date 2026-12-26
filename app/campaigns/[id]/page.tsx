import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Fingerprint, GitBranch, ShieldAlert, Clock3 } from "lucide-react";
import { getCampaignDetail } from "@/lib/server-data";
import { CampaignReviewControls } from "@/components/campaign-review-controls";

export default async function CampaignDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const campaign = await getCampaignDetail(id);
  if (!campaign) notFound();
  const linked = campaign.relatedReports;
  return <main className="min-h-screen bg-[#080a0d] px-6 py-8 text-slate-100"><div className="mx-auto max-w-5xl">
    <Link href="/campaigns" className="mb-8 inline-flex items-center gap-2 text-xs text-slate-400 hover:text-white"><ArrowLeft size={14}/> All campaigns</Link>
    <div className="flex flex-wrap items-start justify-between gap-4"><div><div className="kicker mb-2">Investigation / {campaign.id}</div><h1 className="text-3xl font-semibold tracking-tight">{campaign.name}</h1><p className="mt-2 text-sm text-slate-500">{campaign.category} · Updated {campaign.updated}</p></div><span className="rounded-full border border-slate-300/20 bg-slate-300/[.07] px-3 py-1.5 text-[10px] text-slate-200">{campaign.confidence}</span></div>
    <div className="mt-7 grid gap-4 sm:grid-cols-3"><div className="panel p-4"><div className="kicker">Reports in cluster</div><div className="mt-2 text-3xl font-semibold">{campaign.reports}</div></div><div className="panel p-4"><div className="kicker">Shared indicators</div><div className="mt-2 text-3xl font-semibold">{campaign.indicators.length}</div></div><div className="panel p-4"><div className="kicker">Review state</div><div className="mt-3 text-sm text-slate-200">{campaign.status?.replaceAll("_", " ") ?? "unverified"}</div></div></div>
    <section className="panel mt-6 p-5">
      <div className="mb-4 flex items-center gap-2"><GitBranch size={16} className="text-slate-200"/><h2 className="text-sm font-semibold">Evidence relationships</h2></div>
      <div className="grid gap-3 md:grid-cols-2">
        <div className="rounded-xl border border-white/[.07] bg-white/[.02] p-4">
          <div className="kicker mb-3">Reports in this cluster</div>
          <div className="space-y-2">{linked.length ? linked.map((report) => <div key={report.id} className="flex items-center justify-between gap-3 text-xs">{report.simulated ? <span className="min-w-0 flex-1 truncate text-slate-200">{report.title}</span> : <Link href={`/reports/${report.id}`} className="min-w-0 flex-1 truncate text-slate-200 hover:text-white">{report.title}</Link>}<span className="shrink-0 text-[10px] text-slate-500">{report.simulated ? "Demo" : "Stored"}</span></div>) : <p className="text-xs text-slate-500">No linked reports are available.</p>}</div>
        </div>
        <div className="rounded-xl border border-white/[.07] bg-white/[.02] p-4">
          <div className="kicker mb-3">Recorded matching evidence</div>
          <div className="space-y-2">{campaign.evidence.length ? campaign.evidence.map((item, index) => <div key={index} className="flex flex-wrap items-center justify-between gap-3 text-xs"><span className="text-slate-200">{item.verification_status === "rejected" ? "Rejected indicator" : item.indicator}</span><span className={`rounded px-2 py-1 text-[9px] uppercase tracking-wider ${item.verification_status === "confirmed" ? "bg-emerald-300/10 text-emerald-200" : item.verification_status === "rejected" ? "bg-rose-300/10 text-rose-200" : "bg-white/[.06] text-slate-400"}`}>{item.verification_status}</span><span className="text-[10px] text-slate-500">{linked.find((report) => report.id === item.report_id)?.title ?? "Linked report"}</span></div>) : <p className="text-xs text-slate-500">{campaign.simulated ? "Seed relationships are illustrative, not database evidence." : "No evidence rows are recorded for this campaign yet."}</p>}</div>
        </div>
      </div>
      <p className="mt-4 text-[10px] leading-5 text-slate-500">Only stored report links and evidence records are shown here. Phone and payment identifiers are masked; raw report text remains analyst-only.</p>
    </section>
    <CampaignReviewControls campaignId={campaign.id} status={campaign.status ?? "unverified"} simulated={campaign.simulated} evidence={campaign.evidence}/>
    <div className="mt-6 grid gap-6 lg:grid-cols-2"><section className="panel p-5"><div className="mb-4 flex items-center gap-2"><Fingerprint size={15} className="text-slate-200"/><h2 className="text-sm font-semibold">Shared indicators</h2></div><div className="space-y-3">{campaign.indicators.length ? campaign.indicators.map((indicator)=><div key={indicator} className="rounded-lg border border-white/[.07] bg-white/[.025] p-3"><div className="text-xs text-slate-200">{indicator}</div><div className="mt-1 text-[10px] text-slate-600">Extracted from linked reports; analyst verification shown above</div></div>) : <p className="text-xs text-slate-500">No un-rejected shared indicators remain in this campaign.</p>}</div></section><section className="panel p-5"><div className="mb-4 flex items-center gap-2"><Clock3 size={15} className="text-slate-200"/><h2 className="text-sm font-semibold">Related reports</h2></div><div className="space-y-3">{linked.map((report)=><div key={report.id} className="border-b border-white/[.06] pb-3 last:border-0">{report.simulated ? <span className="text-xs text-slate-200">{report.title}</span> : <Link href={`/reports/${report.id}`} className="text-xs text-slate-200 hover:text-white">{report.title}</Link>}<div className="mt-1 text-[10px] text-slate-600">{report.id} · {report.time} · {report.simulated ? "SIMULATED" : "LIVE"}</div></div>)}</div></section></div>
    <div className="mt-6 flex items-start gap-3 rounded-xl border border-amber-300/15 bg-amber-300/[.04] p-4"><ShieldAlert size={16} className="mt-0.5 shrink-0 text-amber-200"/><p className="text-[11px] leading-5 text-slate-400">{campaign.summary ?? "A campaign is a working hypothesis, not proof of shared ownership or attribution."} Review the underlying evidence before publishing or taking action.</p></div>
  </div></main>;
}
