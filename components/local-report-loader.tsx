"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { getLocalDetailedReport, type LocalDetailedReport } from "@/lib/local-screenings";
import ReportViewer from "@/app/patient/screening/[id]/report-viewer";
import PrintButton from "@/components/print-button";

export default function LocalReportLoader({ screeningId }: { screeningId: string }) {
  const [report, setReport] = useState<LocalDetailedReport | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setReport(getLocalDetailedReport(screeningId));
    setLoaded(true);
  }, [screeningId]);

  if (!loaded) {
    return (
      <div className="py-12 text-center text-sm text-slate-500">
        Loading on-device screening report...
      </div>
    );
  }

  if (!report) {
    return (
      <div className="card mx-auto max-w-xl text-center space-y-3">
        <h2 className="font-display text-xl text-slate-900">Report Not Found On This Browser</h2>
        <p className="text-sm text-slate-500">
          On-device screening reports are stored locally in browser storage. Start a new screening scan to generate a fresh report.
        </p>
        <div className="pt-2 flex justify-center gap-3">
          <Link href="/patient/screening/new" className="btn-primary">
            Start New Screening
          </Link>
          <Link href="/patient/history" className="btn-secondary">
            Screening History
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link href="/patient/history" className="text-sm font-medium text-brand-600 hover:underline">
            ← Back to Screening History
          </Link>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">Clinical AI Grading Report</h1>
          <p className="text-sm text-slate-500 font-mono mt-1">On-Device Session: {report.id}</p>
        </div>
        <PrintButton />
      </div>

      <ReportViewer
        screening={{
          ...report,
          screeningDate: new Date(report.screeningDate),
        }}
      />
    </div>
  );
}
