import { getLocalActor } from "@/lib/local-context";
import DashboardNav from "@/components/dashboard-nav";
import DisclaimerBanner from "@/components/disclaimer-banner";
import ChatbotWidget from "@/components/chatbot-widget";
import SyncStatus from "@/components/sync-status";

export default async function PatientLayout({ children }: { children: React.ReactNode }) {
  const user = await getLocalActor("PATIENT");

  return (
    <div className="min-h-screen bg-[#F4F8FC] dark:bg-slate-950 transition-colors duration-200">
      <DashboardNav name={user.name} role={user.role} />
      <DisclaimerBanner />
      <ChatbotWidget />
      <SyncStatus />
      <main className="mx-auto max-w-5xl px-6 py-8">{children}</main>
    </div>
  );
}
