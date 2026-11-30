"use client";

import { ScanEye, History, GraduationCap, MessageCircle } from "lucide-react";
import DashboardCard from "@/components/dashboard-card";
import { DoctorMascot } from "@/components/mascots/drishai-mascots";

const NAV_CARDS = [
  { icon: ScanEye, title: "Take / upload a scan", desc: "Start a new on-device retinal screening", href: "/patient/scan", cta: "Start screening" },
  { icon: History, title: "Screening history", desc: "View past screenings and reports", href: "/patient/history", cta: "View history" },
  { icon: GraduationCap, title: "Clinical Training Lab", desc: "Explore interactive DR lesions and AI comparisons", href: "/training", cta: "Open Training Lab" },
];

export default function PatientHome() {
  return (
    <div className="space-y-6">
      <div className="card flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between bg-gradient-to-r from-white via-[#EFF6FF]/60 to-white">
        <div className="flex items-center gap-4">
          <DoctorMascot size="md" interactive={true} syncWithChatbot={true} className="shrink-0" />
          <div>
            <h1 className="animate-fade-up font-display text-2xl text-slate-900 dark:text-white">
              Retinal Screening Portal
            </h1>
            <p className="mt-1 animate-fade-up text-sm text-slate-500 dark:text-slate-400" style={{ animationDelay: "40ms" }}>
              Run instant on-device eye screenings, review reports, or ask Dr. AI for friendly guidance.
            </p>
          </div>
        </div>
      </div>

      <div className="stagger grid gap-4 sm:grid-cols-2">
        {NAV_CARDS.map((c) => (
          <DashboardCard key={c.title} {...c} />
        ))}
        <DashboardCard
          icon={MessageCircle}
          title="Ask Dr. AI assistant"
          desc="Get friendly answers about DR stages, scans, and eye care"
          cta="Open Dr. AI chat"
          onClick={() => window.dispatchEvent(new CustomEvent("drishai:open-chatbot"))}
        />
      </div>
    </div>
  );
}
