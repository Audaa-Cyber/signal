import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { AnalystReportViewer } from "@/components/analyst-report-viewer";

export default async function AnalystReportPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <main className="min-h-screen bg-[#080a0d] px-6 py-8 text-slate-100">
    <div className="mx-auto max-w-4xl">
      <Link href="/campaigns" className="mb-8 inline-flex items-center gap-2 text-xs text-slate-400 hover:text-white"><ArrowLeft size={14}/> Back to investigations</Link>
      <div className="kicker mb-2">Analyst workspace / Evidence</div>
      <h1 className="text-3xl font-semibold tracking-tight">Report evidence</h1>
      <p className="mt-2 text-sm text-slate-500">Private source material for authorized investigation.</p>
      <div className="mt-7"><AnalystReportViewer reportId={id}/></div>
    </div>
  </main>;
}
