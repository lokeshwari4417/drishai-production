import Link from "next/link";
import { prisma } from "@/lib/prisma";
import SeverityBadge from "@/components/severity-badge";
import LocalHistoryList from "@/components/local-history-list";

export const dynamic = "force-dynamic";

export default async function PatientHistoryPage() {
  const patient = await prisma.patient
    .findFirst({
      orderBy: { createdAt: "asc" },
      include: { screenings: { orderBy: { screeningDate: "desc" }, include: { images: true } } },
    })
    .catch(() => null);

  const recentScreenings =
    patient?.screenings ??
    (await prisma.screeningRecord
      .findMany({
        orderBy: { screeningDate: "desc" },
        take: 18,
        include: { images: true },
      })
      .catch(() => []));

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Screening History
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Every retinal scan captured or uploaded on this device, newest first.
          </p>
        </div>
        <Link href="/patient/scan" className="btn-primary">
          + New Retinal Scan
        </Link>
      </div>

      {recentScreenings.length > 0 && (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {recentScreenings.map((s) => (
            <Link
              key={s.id}
              href={`/patient/history/${s.id}`}
              className="card-interactive block"
            >
              {s.images[0] && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={s.images[0].imagePath}
                  alt="Fundus scan"
                  className="mb-3 h-36 w-full rounded-xl object-cover"
                />
              )}
              <SeverityBadge stageKey={s.drStage as any} />
              <p className="mt-2 text-xs text-slate-500">
                {new Date(s.screeningDate).toLocaleDateString()}
              </p>
            </Link>
          ))}
        </div>
      )}

      <LocalHistoryList hasDbScans={recentScreenings.length > 0} />
    </div>
  );
}
