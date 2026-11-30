import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import Link from "next/link";
import ReportViewer from "./report-viewer";
import PrintButton from "@/components/print-button";
import LocalReportLoader from "@/components/local-report-loader";

export const dynamic = "force-dynamic";

interface RouteParams {
  params: {
    id: string;
  };
}

export default async function ScreeningReportPage({ params }: RouteParams) {
  const screening = await prisma.screeningRecord
    .findUnique({
      where: { id: params.id },
      include: {
        patient: true,
        images: true,
        analysis: true,
      },
    })
    .catch(() => null);

  if (!screening) {
    if (params.id.startsWith("local-")) {
      return <LocalReportLoader screeningId={params.id} />;
    }
    notFound();
  }

  return (
    <div className="mx-auto max-w-5xl">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link href="/patient/screening/history" className="text-sm font-medium text-brand-600 hover:text-brand-800">
            ← Back to Screening History
          </Link>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">Clinical AI Grading Report</h1>
          <p className="text-sm text-slate-500 font-mono mt-1">Screening Session: {screening.id}</p>
        </div>

        <PrintButton />
      </div>

      <ReportViewer screening={screening} />
    </div>
  );
}
