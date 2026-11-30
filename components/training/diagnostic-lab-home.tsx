"use client";

import Link from "next/link";
import { useEffect, useState, useCallback } from "react";
import {
  ArrowRight,
  Crosshair,
  Activity,
  BookOpen,
  Lock,
  CheckCircle2,
  Sliders,
  RotateCcw,
  ChevronRight,
  Play,
  RefreshCw,
} from "lucide-react";
import {
  TRAINING_CASES,
  TRAINING_STAGES,
  LEARNING_TOPICS,
  LESION_CATEGORIES,
} from "@/lib/training-cases";
import { DR_STAGES } from "@/lib/dr-stages";
import {
  fetchTrainingProgress,
  updateTrainingProgressSettings,
  resetServerTrainingProgress,
} from "@/lib/training-api";
import type { ServerProgressAnalytics } from "@/lib/training-server-store";

function TrendSparkline({
  points,
}: {
  points: { index: number; label: string; accuracy: number; caseCode: string }[];
}) {
  if (points.length === 0) {
    return (
      <div className="flex h-10 items-center text-xs text-slate-400">
        Complete a case to plot trend
      </div>
    );
  }

  const width = 176;
  const height = 38;
  const pad = 4;

  const coords = points.map((pt, i) => {
    const x =
      points.length === 1
        ? width / 2
        : pad + (i / (points.length - 1)) * (width - pad * 2);
    const y = height - pad - (pt.accuracy / 100) * (height - pad * 2);
    return { x, y, ...pt };
  });

  const polyline = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(" ");

  return (
    <div className="flex items-center gap-3">
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        className="overflow-visible"
        aria-label="Recent diagnostic accuracy trend"
      >
        <line
          x1={pad}
          y1={height - pad - 0.75 * (height - pad * 2)}
          x2={width - pad}
          y2={height - pad - 0.75 * (height - pad * 2)}
          stroke="#E2E8F0"
          strokeDasharray="2 2"
        />
        <polyline
          fill="none"
          stroke="#0F766E"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={polyline}
        />
        {coords.map((c) => (
          <circle
            key={c.index}
            cx={c.x}
            cy={c.y}
            r={2.5}
            fill="#FFFFFF"
            stroke="#0F766E"
            strokeWidth="1.75"
          >
            <title>{`${c.caseCode}: ${c.accuracy}% cumulative accuracy`}</title>
          </circle>
        ))}
      </svg>
      <span className="font-mono text-xs font-semibold tabular-nums text-slate-700">
        {points[points.length - 1].accuracy}%
      </span>
    </div>
  );
}

export default function DiagnosticLabHome() {
  const [analytics, setAnalytics] = useState<ServerProgressAnalytics | null>(null);
  const [persistenceMode, setPersistenceMode] = useState<string>("local-json-file");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showSettings, setShowSettings] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      const res = await fetchTrainingProgress();
      setAnalytics(res.analytics);
      setPersistenceMode(res.persistenceMode);
    } catch (err: any) {
      setError(err.message || "Could not load training telemetry.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    window.addEventListener("drishai:training-updated", load);
    return () => window.removeEventListener("drishai:training-updated", load);
  }, [load]);

  if (loading && !analytics) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-12 text-center">
        <div className="mx-auto h-6 w-6 animate-spin rounded-full border-2 border-slate-200 border-t-teal-700" />
        <p className="mt-3 text-sm text-slate-600">Loading Clinical Training Lab…</p>
      </div>
    );
  }

  if (error || !analytics) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50/70 p-8 text-center">
        <p className="text-sm font-semibold text-red-900">
          {error || "Training telemetry unavailable."}
        </p>
        <button
          type="button"
          onClick={load}
          className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800"
        >
          <RefreshCw size={13} />
          Retry
        </button>
      </div>
    );
  }

  const levelMeta = TRAINING_STAGES.find((s) => s.id === analytics.currentLevel)!;
  const hasPriorActivity = analytics.totalCasesAttempted > 0;

  return (
    <div className="space-y-8">
      {/* Header */}
      <section className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-6 md:flex-row md:items-end">
        <div>
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-teal-700">
            DRISHAI
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
            CLINICAL TRAINING LAB
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-slate-600">
            Develop your retinal screening expertise through interactive AI-assisted diagnostic simulations.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/training/challenge"
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-teal-800"
          >
            <Play size={13} />
            <span>{hasPriorActivity ? "Resume Training" : "Start Training"}</span>
          </Link>

          <button
            type="button"
            onClick={() => setShowSettings((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
              showSettings
                ? "border-slate-900 bg-slate-900 text-white"
                : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50"
            }`}
          >
            <Sliders size={13.5} />
            <span>Thresholds</span>
          </button>
        </div>
      </section>

      {/* Collapsible Progression Thresholds Panel */}
      {showSettings && (
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Level Unlock &amp; Passing Threshold Configuration
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Configure required accuracy and minimum case count to unlock Level 2 (Resident) and Level 3 (Retina Specialist).
              </p>
            </div>
            <button
              type="button"
              onClick={async () => {
                const res = await resetServerTrainingProgress();
                setAnalytics(res.analytics);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50"
            >
              <RotateCcw size={13} />
              Reset Lab Progress
            </button>
          </div>

          <div className="mt-4 grid gap-4 border-t border-slate-100 pt-4 sm:grid-cols-3">
            <div>
              <label
                className="block text-xs font-medium text-slate-700"
                htmlFor="threshold-select"
              >
                Passing Accuracy Threshold
              </label>
              <select
                id="threshold-select"
                value={analytics.passingThreshold}
                onChange={async (e) => {
                  const res = await updateTrainingProgressSettings({
                    passingThreshold: Number(e.target.value),
                  });
                  setAnalytics(res.analytics);
                }}
                className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 outline-none focus:border-teal-600"
              >
                <option value={60}>60% (Introductory)</option>
                <option value={70}>70% (Standard)</option>
                <option value={75}>75% (Clinical Default)</option>
                <option value={80}>80% (Strict)</option>
                <option value={90}>90% (Mastery)</option>
              </select>
            </div>

            <div>
              <label
                className="block text-xs font-medium text-slate-700"
                htmlFor="mincases-select"
              >
                Minimum Cases Per Level
              </label>
              <select
                id="mincases-select"
                value={analytics.minCasesPerStage}
                onChange={async (e) => {
                  const res = await updateTrainingProgressSettings({
                    minCasesPerStage: Number(e.target.value),
                  });
                  setAnalytics(res.analytics);
                }}
                className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 outline-none focus:border-teal-600"
              >
                <option value={1}>1 unique case</option>
                <option value={2}>2 unique cases (Default)</option>
                <option value={3}>3 unique cases</option>
              </select>
            </div>

            <div className="flex items-end">
              <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={analytics.instructorUnlockAll}
                  onChange={async (e) => {
                    const res = await updateTrainingProgressSettings({
                      instructorUnlockAll: e.target.checked,
                    });
                    setAnalytics(res.analytics);
                  }}
                  className="h-4 w-4 rounded border-slate-300 accent-teal-700"
                />
                <span>Instructor Override: Unlock all levels</span>
              </label>
            </div>
          </div>
        </section>
      )}

      {/* Compact Performance Overview */}
      <section
        aria-label="Diagnostic training telemetry"
        className="grid divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-5"
      >
        <div className="p-5">
          <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
            Total Cases Completed
          </p>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-semibold tabular-nums text-slate-900">
              {analytics.uniqueCasesCompleted}
            </span>
            <span className="text-xs text-slate-500">
              / {TRAINING_CASES.length} ({analytics.totalCasesAttempted} runs)
            </span>
          </div>
        </div>

        <div className="p-5">
          <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
            Diagnostic Accuracy
          </p>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-semibold tabular-nums text-slate-900">
              {analytics.diagnosticAccuracyPct !== null
                ? `${analytics.diagnosticAccuracyPct}%`
                : "—"}
            </span>
            <span className="text-xs text-slate-500">
              {analytics.totalCasesAttempted > 0
                ? `${analytics.correctDiagnoses}/${analytics.totalCasesAttempted} verified`
                : "No submissions"}
            </span>
          </div>
        </div>

        <div className="p-5">
          <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
            Current Learning Level
          </p>
          <div className="mt-2">
            <p className="text-sm font-semibold text-teal-800">{levelMeta.name}</p>
            <p className="mt-0.5 text-xs text-slate-500">
              Streak:{" "}
              <span className="font-mono font-medium text-slate-700">
                {analytics.consecutiveCorrect} consecutive
              </span>
            </p>
          </div>
        </div>

        <div className="p-5">
          <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
            Training Sessions
          </p>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-semibold tabular-nums text-slate-900">
              {analytics.sessionsCompleted}
            </span>
            <span className="text-xs text-slate-500">
              AI conc:{" "}
              <strong className="font-mono text-slate-700">
                {analytics.aiConcordancePct !== null
                  ? `${analytics.aiConcordancePct}%`
                  : "—"}
              </strong>
            </span>
          </div>
        </div>

        <div className="p-5">
          <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
            Recent Performance
          </p>
          <div className="mt-2">
            <TrendSparkline points={analytics.recentTrend} />
          </div>
        </div>
      </section>

      {/* Three Primary Training Modules */}
      <section aria-label="Training modules">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
            Training Modules
          </h2>
          <span className="text-xs text-slate-500">
            Live TF.js EfficientNet · Real Grad-CAM · Server-persisted telemetry
          </span>
        </div>

        <div className="grid gap-5 lg:grid-cols-3">
          {/* MODULE 01 — SPOT THE LESION */}
          <Link
            href="/training/analysis"
            className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 shadow-xs transition-all hover:border-teal-300 hover:shadow-md"
          >
            <div>
              <div className="flex items-center justify-between">
                <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-teal-700">
                  MODULE 01 — SPOT THE LESION
                </span>
                <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-teal-100 bg-teal-50 text-teal-700 transition-colors group-hover:bg-teal-700 group-hover:text-white">
                  <Crosshair size={16} />
                </span>
              </div>

              <h3 className="mt-4 text-lg font-semibold tracking-tight text-slate-900">
                Interactive Lesion Localization
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                Identify and mark abnormalities directly on retinal fundus images using circle or
                drawn box ROIs, Red-Free optics, and precision/recall/IoU evaluation.
              </p>

              <div className="mt-4 flex flex-wrap gap-1.5">
                {LESION_CATEGORIES.map((lesion) => (
                  <span
                    key={lesion.id}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-700"
                  >
                    <span
                      className="h-1.5 w-1.5 rounded-full"
                      style={{ backgroundColor: lesion.colorHex }}
                    />
                    {lesion.name}
                  </span>
                ))}
              </div>
            </div>

            <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4 text-xs font-semibold text-teal-800">
              <span>
                Lesion accuracy:{" "}
                <span className="font-mono">
                  {analytics.lesionAccuracyPct !== null
                    ? `${analytics.lesionAccuracyPct}%`
                    : "Start module"}
                </span>
              </span>
              <ArrowRight
                size={14}
                className="transition-transform group-hover:translate-x-0.5"
              />
            </div>
          </Link>

          {/* MODULE 02 — HUMAN VS AI */}
          <Link
            href="/training/challenge"
            className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 shadow-xs transition-all hover:border-teal-300 hover:shadow-md"
          >
            <div>
              <div className="flex items-center justify-between">
                <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-cyan-800">
                  MODULE 02 — HUMAN VS AI
                </span>
                <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-cyan-100 bg-cyan-50 text-cyan-800 transition-colors group-hover:bg-cyan-700 group-hover:text-white">
                  <Activity size={16} />
                </span>
              </div>

              <h3 className="mt-4 text-lg font-semibold tracking-tight text-slate-900">
                Blind Diagnostic Grading Exam
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                Evaluate retinal scans independently across 5-case diagnostic exams and compare your
                grades against AI predictions, Grad-CAM maps, and verified clinical labels.
              </p>

              <div className="mt-4 grid grid-cols-5 gap-1 text-center font-mono text-[10px] font-medium">
                {["0 No DR", "1 Mild", "2 Mod", "3 Sev", "4 PDR"].map((g) => (
                  <span
                    key={g}
                    className="rounded border border-slate-200 bg-slate-50 py-1 text-slate-600"
                  >
                    {g}
                  </span>
                ))}
              </div>
            </div>

            <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4 text-xs font-semibold text-cyan-800">
              <span>Launch 5-case exam &amp; confusion matrix</span>
              <ArrowRight
                size={14}
                className="transition-transform group-hover:translate-x-0.5"
              />
            </div>
          </Link>

          {/* MODULE 03 — CLINICAL LEARNING */}
          <Link
            href="/training/learn"
            className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 shadow-xs transition-all hover:border-teal-300 hover:shadow-md"
          >
            <div>
              <div className="flex items-center justify-between">
                <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                  MODULE 03 — CLINICAL LEARNING
                </span>
                <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-slate-100 text-slate-700 transition-colors group-hover:bg-slate-900 group-hover:text-white">
                  <BookOpen size={16} />
                </span>
              </div>

              <h3 className="mt-4 text-lg font-semibold tracking-tight text-slate-900">
                Ocular Anatomy &amp; Lesion Atlas
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                Learn ocular cross-sectional anatomy, retinal pathology, all diabetic lesion
                types, NPDR/PDR grading rules, and systematic clinical interpretation.
              </p>

              <div className="mt-4">
                <div className="flex items-center justify-between text-[11px] text-slate-500">
                  <span>Curriculum reviewed</span>
                  <span className="font-mono font-semibold text-slate-700">
                    {analytics.completedLearningTopics.length}/{LEARNING_TOPICS.length} topics
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-teal-700 transition-all duration-300"
                    style={{
                      width: `${Math.round(
                        (analytics.completedLearningTopics.length / LEARNING_TOPICS.length) * 100
                      )}%`,
                    }}
                  />
                </div>
              </div>
            </div>

            <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4 text-xs font-semibold text-slate-800">
              <span>Interactive eye anatomy &amp; 11 lessons</span>
              <ArrowRight
                size={14}
                className="transition-transform group-hover:translate-x-0.5"
              />
            </div>
          </Link>
        </div>
      </section>

      {/* Progressive Learning Levels (INTERN / RESIDENT / RETINA SPECIALIST) */}
      <section aria-label="Progressive learning levels">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
            Learning Progress &amp; Clinical Levels
          </h2>
          <span className="font-mono text-[11px] text-slate-500">
            Pass requirement: ≥{analytics.passingThreshold}% accuracy across ≥{analytics.minCasesPerStage} cases per level
          </span>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {TRAINING_STAGES.map((stage) => {
            const stats = analytics.stages[stage.id];
            const levelCasesCount = TRAINING_CASES.filter((c) => c.stage === stage.id).length;

            return (
              <div
                key={stage.id}
                className={`flex flex-col justify-between rounded-xl border p-5 transition-colors ${
                  stats.unlocked
                    ? "border-slate-200 bg-white"
                    : "border-slate-200/70 bg-slate-50/70"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      {stage.code} · {levelCasesCount} Cases
                    </span>
                    {stats.passed ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-800">
                        <CheckCircle2 size={12} />
                        Milestone Complete
                      </span>
                    ) : stats.unlocked ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-teal-200 bg-teal-50 px-2 py-0.5 text-[11px] font-medium text-teal-800">
                        Unlocked
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-500">
                        <Lock size={11} />
                        Locked
                      </span>
                    )}
                  </div>

                  <h3 className="mt-2.5 text-base font-semibold text-slate-900">{stage.name}</h3>
                  <p className="mt-1 text-xs text-slate-600">{stage.subtitle}</p>

                  <ul className="mt-3 space-y-1.5 text-xs text-slate-600">
                    {stage.focus.map((pt) => (
                      <li key={pt} className="flex items-start gap-2">
                        <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-slate-400" />
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-5 border-t border-slate-100 pt-3.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-500">
                      Cases:{" "}
                      <strong className="font-mono text-slate-800">{stats.uniqueCasesCount}</strong>
                      /{analytics.minCasesPerStage} min
                    </span>
                    <span className="font-mono font-semibold text-slate-800">
                      {stats.attemptsCount > 0 ? `${stats.accuracyPct}% acc` : "—"}
                    </span>
                  </div>

                  {stats.unlocked && (
                    <div className="mt-3 flex gap-2">
                      <Link
                        href={`/training/analysis?stage=${stage.id}`}
                        className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-100"
                      >
                        Spot Lesion <ChevronRight size={12} />
                      </Link>
                      <Link
                        href={`/training/challenge?stage=${stage.id}`}
                        className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-slate-800"
                      >
                        Blind Exam <ChevronRight size={12} />
                      </Link>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Grade-Wise Performance + Training History */}
      <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
        {/* Performance by Severity Grade */}
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <h2 className="text-sm font-semibold text-slate-900">
            Performance by Severity Grade
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Diagnostic accuracy stratified across ICDR 0–4
          </p>
          <div className="mt-4 space-y-3">
            {analytics.gradeWisePerformance.map((g) => (
              <div key={g.grade} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-800">
                    G{g.grade} · {g.label}
                  </span>
                  <span className="font-mono text-slate-600">
                    {g.attempts > 0 ? `${g.correct}/${g.attempts} (${g.accuracyPct}%)` : "—"}
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{
                      width: `${g.accuracyPct ?? 0}%`,
                      backgroundColor: DR_STAGES[g.grade].colorHex,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Recent Training History Ledger */}
        <section
          aria-label="Training history"
          className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-3.5">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Recent Training History</h2>
              <p className="text-xs text-slate-500">
                Server-persisted submissions via <code className="rounded bg-slate-100 px-1 py-0.5 font-mono">/api/training</code>
              </p>
            </div>
            <span className="font-mono text-[11px] text-slate-500">
              Store: {persistenceMode}
            </span>
          </div>

          {analytics.recentAttempts.length === 0 ? (
            <div className="px-6 py-10 text-center">
              <p className="text-sm font-medium text-slate-700">No training submissions yet</p>
              <p className="mt-1 text-xs text-slate-500">
                Complete cases in Module 01 (Spot the Lesion) or Module 02 (Human vs AI) to populate your clinical scorecard.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-5 py-2.5 font-medium">Case</th>
                    <th className="px-5 py-2.5 font-medium">Module</th>
                    <th className="px-5 py-2.5 font-medium">Your Output</th>
                    <th className="px-5 py-2.5 font-medium">AI Output</th>
                    <th className="px-5 py-2.5 font-medium">Truth</th>
                    <th className="px-5 py-2.5 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {analytics.recentAttempts.slice(0, 8).map((att) => (
                    <tr key={att.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3">
                        <span className="font-mono font-semibold text-slate-900">
                          {att.caseCode}
                        </span>
                        <span className="ml-2 text-slate-600">{att.caseTitle}</span>
                      </td>
                      <td className="px-5 py-3 text-slate-700">
                        {att.module === "spot_the_lesion" ? "Spot Lesion" : "Human vs AI"}
                      </td>
                      <td className="px-5 py-3 font-mono text-slate-800">
                        {att.module === "human_vs_ai" && att.userGrade !== undefined
                          ? `Grade ${att.userGrade}`
                          : att.lesionMetrics
                          ? `${att.lesionMetrics.identificationAccuracyPct}% (IoU ${att.lesionMetrics.meanIoU.toFixed(2)})`
                          : "—"}
                      </td>
                      <td className="px-5 py-3 font-mono text-slate-600">
                        {att.aiGrade !== undefined && att.aiGrade !== null && !att.aiIsMock
                          ? `Grade ${att.aiGrade} (${Math.round((att.aiConfidence ?? 0) * 100)}%)`
                          : "N/A"}
                      </td>
                      <td className="px-5 py-3 font-mono font-medium text-slate-900">
                        Grade {att.groundTruthGrade}
                      </td>
                      <td className="px-5 py-3">
                        <span
                          className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium ${
                            att.isCorrect
                              ? "bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200"
                              : "bg-amber-50 text-amber-800 ring-1 ring-amber-200"
                          }`}
                        >
                          {att.isCorrect ? "Concordant" : "Review"}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
