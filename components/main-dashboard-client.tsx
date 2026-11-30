"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ScanEye,
  Stethoscope,
  Building2,
  GraduationCap,
  History,
  Activity,
  Sparkles,
  MessageCircleHeart,
  SlidersHorizontal,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
} from "lucide-react";
import { DR_STAGES, type DrStageKey } from "@/lib/dr-stages";
import { readLocalScreenings, type LocalSavedScreening } from "@/lib/local-screenings";
import DashboardCard from "@/components/dashboard-card";
import {
  DoctorMascot,
  EyeMascot,
  CareCompanionMascot,
} from "@/components/mascots/drishai-mascots";

export interface DashboardServerStats {
  dbConnected: boolean;
  totalPatients: number;
  totalScreenings: number;
  urgentScreenings: number;
  stageCounts: Record<string, number>;
}

const CLINICAL_GUIDE_NOTES: Record<
  DrStageKey,
  { timeframe: string; focus: string }
> = {
  NO_DR: {
    timeframe: "Annual exam",
    focus: "Optic disc & vessels appear clear of diabetic lesions.",
  },
  MILD: {
    timeframe: "9–12 mo follow-up",
    focus: "Isolated microaneurysms; reinforce glycemic & BP targets.",
  },
  MODERATE: {
    timeframe: "3–6 mo follow-up",
    focus: "More extensive microaneurysms, dot-blot hemorrhages, or exudates.",
  },
  SEVERE: {
    timeframe: "2–4 wk specialist",
    focus: "Venous beading, IRMA, or widespread 4-quadrant hemorrhages.",
  },
  PROLIFERATIVE: {
    timeframe: "Urgent (<1 wk)",
    focus: "Neovascularization or vitreous/preretinal hemorrhage risk.",
  },
};

export default function MainDashboardClient({
  serverStats,
}: {
  serverStats: DashboardServerStats;
}) {
  const [localScans, setLocalScans] = useState<LocalSavedScreening[]>([]);
  const [trainingStats, setTrainingStats] = useState<{
    completed: number;
    accuracy: number;
    level: string;
  } | null>(null);
  const [selectedStage, setSelectedStage] = useState<DrStageKey>("NO_DR");

  useEffect(() => {
    setLocalScans(readLocalScreenings());

    fetch("/api/training/progress")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.progress) {
          setTrainingStats({
            completed: data.progress.casesCompleted ?? 0,
            accuracy: data.progress.accuracyPercent ?? 0,
            level: data.progress.currentLevel ?? "Resident Level 1",
          });
        }
      })
      .catch(() => null);
  }, []);

  const combinedStageCounts: Record<string, number> = { ...serverStats.stageCounts };
  for (const item of localScans) {
    combinedStageCounts[item.stageKey] = (combinedStageCounts[item.stageKey] ?? 0) + 1;
  }

  const totalCombinedScreenings = serverStats.totalScreenings + localScans.length;
  const localUrgent = localScans.filter((s) => s.grade >= 3).length;
  const totalUrgent = serverStats.urgentScreenings + localUrgent;
  const maxStageBar = Math.max(
    1,
    ...DR_STAGES.map((st) => combinedStageCounts[st.key] ?? 0)
  );

  const selectedStageInfo = DR_STAGES.find((s) => s.key === selectedStage) ?? DR_STAGES[0];

  return (
    <div className="space-y-8">
      {/* Hero / Welcome Banner */}
      <section className="relative overflow-hidden rounded-3xl border border-brand-200/70 bg-gradient-to-br from-white via-[#EFF6FF] to-[#F0FDFA] p-6 sm:p-9 shadow-[0_12px_40px_-14px_rgba(29,78,216,0.14)] dark:border-slate-800 dark:from-slate-900 dark:via-slate-900 dark:to-slate-900">
        <div className="flex flex-col gap-8 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl space-y-4">
            <div className="inline-flex items-center gap-2 rounded-full border border-secondary-200 bg-white/90 px-3.5 py-1 text-xs font-semibold text-secondary-700 shadow-sm dark:border-slate-700 dark:bg-slate-800 dark:text-secondary-400">
              <span className="h-2 w-2 rounded-full bg-mint-500 animate-pulse" />
              On-Device Retinal Screening &bull; Zero Sign-In Required
            </div>

            <h1 className="font-display text-3xl sm:text-5xl tracking-tight text-brand-900 dark:text-white leading-[1.12]">
              Friendly, Clinical-Grade{" "}
              <span className="text-brand-600 dark:text-brand-400">Diabetic Retinopathy</span>{" "}
              Screening
            </h1>

            <p className="text-sm sm:text-base leading-relaxed text-slate-600 dark:text-slate-300">
              Screen retinal fundus photos directly in your browser using DrishAI&apos;s trained EfficientNet deep-learning model, review confidence and attention maps, triage urgent cases, or practice inside our Clinical Training Lab.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link href="/patient/scan" className="btn-primary !px-5 !py-3 text-sm">
                <ScanEye size={17} />
                Start Retinal Scan
              </Link>
              <Link href="/training" className="btn-secondary !px-5 !py-3 text-sm">
                <GraduationCap size={17} className="text-secondary-600" />
                Open Training Lab
              </Link>
              <button
                type="button"
                onClick={() => window.dispatchEvent(new CustomEvent("drishai:open-chatbot"))}
                className="inline-flex items-center gap-2 rounded-xl border border-mint-200 bg-mint-50/90 px-4 py-3 text-sm font-semibold text-mint-600 transition hover:bg-mint-100 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300"
              >
                <MessageCircleHeart size={16} />
                Ask Dr. AI
              </button>
            </div>
          </div>

          {/* Interactive 3D-Style Doctor & Eye Companion Greeting Card */}
          <div className="flex shrink-0 items-center justify-center lg:justify-end">
            <div className="relative flex items-center gap-4 rounded-3xl border border-brand-100 bg-white/95 p-5 shadow-md dark:border-slate-700 dark:bg-slate-800/90">
              <DoctorMascot
                size="xl"
                interactive={true}
                syncWithChatbot={true}
                showStateRing={true}
                title="Click Dr. AI to open interactive eye-health assistant"
              />
              <div className="max-w-[190px] space-y-2">
                <button
                  type="button"
                  onClick={() => window.dispatchEvent(new CustomEvent("drishai:open-chatbot"))}
                  className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-2.5 py-0.5 text-[11px] font-semibold text-brand-700 hover:bg-brand-100 transition-colors dark:bg-brand-950/60 dark:text-brand-300"
                >
                  <Sparkles size={11} />
                  Click Dr. AI to Chat
                </button>
                <p className="text-xs font-medium leading-relaxed text-slate-700 dark:text-slate-200">
                  &ldquo;Upload a clear fundus image anytime — I&apos;ll help explain every stage clearly!&rdquo;
                </p>
                <div className="flex items-center gap-2 pt-1">
                  <EyeMascot size="xs" mood="healthy" />
                  <span className="text-[11px] font-medium text-secondary-700 dark:text-secondary-400">
                    Privacy-first TF.js inference
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Summary Telemetry Cards */}
      <section aria-label="Screening & Model Metrics" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card-interactive !p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Screenings Recorded
            </span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
              <ScanEye size={18} />
            </span>
          </div>
          <p className="mt-3 font-mono text-3xl font-bold text-slate-900 dark:text-white">
            {totalCombinedScreenings}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {serverStats.dbConnected
              ? `${serverStats.totalPatients} patients in clinic DB`
              : `${localScans.length} saved on this browser`}
          </p>
        </div>

        <div className="card-interactive !p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Priority Referrals
            </span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <AlertTriangle size={18} />
            </span>
          </div>
          <p className="mt-3 font-mono text-3xl font-bold text-slate-900 dark:text-white">
            {totalUrgent}
          </p>
          <p className="mt-1 text-xs text-slate-500">Severe NPDR &amp; Proliferative flags</p>
        </div>

        <div className="card-interactive !p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              AI Diagnostic Engine
            </span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-secondary-50 text-secondary-600">
              <Activity size={18} />
            </span>
          </div>
          <p className="mt-3 text-lg font-bold text-slate-900 dark:text-white">EfficientNet TF.js</p>
          <p className="mt-1 text-xs text-slate-500">5-stage ICDR grading + Grad-CAM</p>
        </div>

        <div className="card-interactive !p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Training Lab Mastery
            </span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-mint-50 text-mint-600">
              <GraduationCap size={18} />
            </span>
          </div>
          <p className="mt-3 font-mono text-3xl font-bold text-slate-900 dark:text-white">
            {trainingStats ? `${trainingStats.accuracy}%` : "0%"}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {trainingStats
              ? `${trainingStats.completed} cases · ${trainingStats.level}`
              : "Practice DR screening simulations"}
          </p>
        </div>
      </section>

      {/* Interactive DR Severity Distribution & Clinical Stage Explorer */}
      <section className="grid gap-6 lg:grid-cols-5">
        <div className="card lg:col-span-3 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4 dark:border-slate-800">
            <div>
              <h2 className="font-display text-xl text-slate-900 dark:text-white">
                ICDR Severity Spectrum &amp; Case Analytics
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Click any stage bar to inspect retinal indicators and clinical follow-up guidance.
              </p>
            </div>
            <span className="rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700">
              5 Clinical Grades
            </span>
          </div>

          <div className="space-y-3">
            {DR_STAGES.map((st) => {
              const count = combinedStageCounts[st.key] ?? 0;
              const widthPct = totalCombinedScreenings > 0 ? Math.max(8, Math.round((count / maxStageBar) * 100)) : 16;
              const isSelected = selectedStage === st.key;

              return (
                <button
                  key={st.key}
                  type="button"
                  onClick={() => setSelectedStage(st.key)}
                  className={`w-full rounded-2xl border p-3.5 text-left transition-all ${
                    isSelected
                      ? "border-brand-300 bg-brand-50/50 shadow-sm dark:border-brand-700 dark:bg-slate-800"
                      : "border-slate-100 bg-slate-50/50 hover:border-slate-200 dark:border-slate-800 dark:bg-slate-900"
                  }`}
                >
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="flex items-center gap-2 text-slate-800 dark:text-slate-100">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: st.colorHex }}
                      />
                      Grade {st.grade}: {st.label}
                    </span>
                    <span className="font-mono text-slate-500">
                      {count} {count === 1 ? "case" : "cases"}
                    </span>
                  </div>
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200/70 dark:bg-slate-700">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${widthPct}%`,
                        backgroundColor: st.colorHex,
                        opacity: count > 0 ? 1 : 0.45,
                      }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Stage Clinical Spotlight */}
        <div className="card lg:col-span-2 flex flex-col justify-between bg-gradient-to-b from-white to-sky-50/50 dark:from-slate-900 dark:to-slate-900">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span
                className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold text-white"
                style={{ backgroundColor: selectedStageInfo.colorHex }}
              >
                Grade {selectedStageInfo.grade} &bull; {selectedStageInfo.label}
              </span>
              <span className="text-xs font-semibold text-secondary-700 dark:text-secondary-400">
                {CLINICAL_GUIDE_NOTES[selectedStageInfo.key].timeframe}
              </span>
            </div>

            <div className="rounded-2xl border border-slate-100 bg-white p-4 dark:border-slate-800 dark:bg-slate-800/70">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Clinical Focus
              </p>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-700 dark:text-slate-200">
                {CLINICAL_GUIDE_NOTES[selectedStageInfo.key].focus}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-100 bg-white p-4 dark:border-slate-800 dark:bg-slate-800/70">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Recommended Action
              </p>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-700 dark:text-slate-200">
                {selectedStageInfo.recommendation}
              </p>
            </div>
          </div>

          <div className="mt-6 flex items-center gap-3 rounded-2xl border border-mint-200/80 bg-mint-50/70 p-3.5 dark:border-emerald-900/50 dark:bg-emerald-950/30">
            <CareCompanionMascot size="sm" className="shrink-0" />
            <div className="text-xs text-slate-600 dark:text-slate-300">
              <p className="font-semibold text-slate-800 dark:text-white">On-Device Privacy</p>
              <p className="mt-0.5">Raw eye images run locally in your browser without server upload during inference.</p>
            </div>
          </div>
        </div>
      </section>

      {/* Quick-Access Clinical & Educational Modules */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-2xl text-slate-900 dark:text-white">
              DrishAI Modules &amp; Workspaces
            </h2>
            <p className="text-sm text-slate-500">
              Open any screening, triage, camp workflow, or training simulation directly.
            </p>
          </div>
          <Link
            href="/patient/screening/new"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-600 hover:underline"
          >
            Launch Dual-Eye Wizard
            <ArrowRight size={15} />
          </Link>
        </div>

        <div className="stagger grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <DashboardCard
            icon={ScanEye}
            title="Instant AI Retinal Scan"
            desc="Upload a JPG/PNG fundus photo for immediate on-device DR severity classification and probability breakdown."
            href="/patient/scan"
            cta="Scan an eye"
          />
          <DashboardCard
            icon={History}
            title="Screening History & Reports"
            desc="Browse saved screening assessments, voice summaries, and confidence details."
            href="/patient/history"
            cta="View reports"
          />
          <DashboardCard
            icon={Stethoscope}
            title="Doctor Workspace & Triage"
            desc="Manage patient rosters and review priority-ranked severe retinopathy cases first."
            href="/doctor"
            cta="Open doctor tools"
          />
          <DashboardCard
            icon={Building2}
            title="NGO & Screening Camps"
            desc="Bulk import camp patients via CSV and route screening reports to eye specialists."
            href="/ngo"
            cta="Open NGO hub"
          />
          <DashboardCard
            icon={GraduationCap}
            title="Clinical Training Lab"
            desc="Practice lesion localization, blind diagnostic challenges, and Grad-CAM AI explanations."
            href="/training"
            cta="Start training"
          />
          <DashboardCard
            icon={SlidersHorizontal}
            title="Operations Analytics"
            desc="View stage distributions, directory roles, and system screening telemetry."
            href="/admin"
            cta="View analytics"
          />
        </div>
      </section>

      {/* Safe Screening Checklist Footer Card */}
      <section className="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-secondary-600" />
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Good Fundus Photography Checklist
              </h3>
              <ul className="mt-1.5 flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-500">
                <li className="flex items-center gap-1">
                  <CheckCircle2 size={13} className="text-mint-500" /> Centered optic disc &amp; macula
                </li>
                <li className="flex items-center gap-1">
                  <CheckCircle2 size={13} className="text-mint-500" /> Even lighting without harsh glare
                </li>
                <li className="flex items-center gap-1">
                  <CheckCircle2 size={13} className="text-mint-500" /> Sharp retinal vessel contrast
                </li>
              </ul>
            </div>
          </div>

          <button
            type="button"
            onClick={() => window.dispatchEvent(new CustomEvent("drishai:open-chatbot"))}
            className="btn-secondary shrink-0 text-xs"
          >
            Have questions? Ask Dr. AI
          </button>
        </div>
      </section>
    </div>
  );
}
