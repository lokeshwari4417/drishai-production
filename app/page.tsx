import { prisma } from "@/lib/prisma";
import DashboardNav from "@/components/dashboard-nav";
import DisclaimerBanner from "@/components/disclaimer-banner";
import ChatbotWidget from "@/components/chatbot-widget";
import SyncStatus from "@/components/sync-status";
import MainDashboardClient, { type DashboardServerStats } from "@/components/main-dashboard-client";

export const dynamic = "force-dynamic";

async function loadServerStats(): Promise<DashboardServerStats> {
  try {
    const [totalPatients, totalScreenings, urgentScreenings, stageGroups] = await Promise.all([
      prisma.patient.count(),
      prisma.screeningRecord.count(),
      prisma.screeningRecord.count({
        where: { drStage: { in: ["SEVERE", "PROLIFERATIVE"] } },
      }),
      prisma.screeningRecord.groupBy({
        by: ["drStage"],
        _count: { _all: true },
      }),
    ]);

    const stageCounts: Record<string, number> = {};
    for (const row of stageGroups) {
      if (row.drStage) stageCounts[row.drStage] = row._count._all;
    }

    return {
      dbConnected: true,
      totalPatients,
      totalScreenings,
      urgentScreenings,
      stageCounts,
    };
  } catch {
    return {
      dbConnected: false,
      totalPatients: 0,
      totalScreenings: 0,
      urgentScreenings: 0,
      stageCounts: {},
    };
  }
}

export default async function HomePage() {
  const serverStats = await loadServerStats();

  return (
    <div className="min-h-screen bg-[#F4F8FC] dark:bg-slate-950 transition-colors duration-200">
      <DashboardNav role="PATIENT" name="DrishAI Suite" />
      <DisclaimerBanner />
      <ChatbotWidget />
      <SyncStatus />
      <main className="mx-auto max-w-6xl px-4 sm:px-6 py-7 sm:py-9">
        <MainDashboardClient serverStats={serverStats} />
      </main>
    </div>
  );
}
