"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, useCallback } from "react";
import {
  ArrowLeft,
  Eye,
  Activity,
  BookOpen,
  Crosshair,
  LayoutGrid,
  ShieldCheck,
} from "lucide-react";
import { fetchTrainingProgress } from "@/lib/training-api";
import type { TrainingStageId } from "@/lib/training-cases";

const NAV_ITEMS = [
  { href: "/training", label: "Lab Home", icon: LayoutGrid, exact: true },
  { href: "/training/analysis", label: "Spot the Lesion", icon: Crosshair, exact: false },
  { href: "/training/challenge", label: "Human vs AI", icon: Activity, exact: false },
  { href: "/training/learn", label: "Clinical Learning", icon: BookOpen, exact: false },
];

const LEVEL_BADGES: Record<TrainingStageId, string> = {
  1: "Level 1 · Intern",
  2: "Level 2 · Resident",
  3: "Level 3 · Retina Specialist",
};

export default function TrainingShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [currentLevel, setCurrentLevel] = useState<TrainingStageId>(1);
  const [accuracyPct, setAccuracyPct] = useState<number | null>(null);

  const sync = useCallback(async () => {
    try {
      const res = await fetchTrainingProgress();
      setCurrentLevel(res.analytics.currentLevel);
      setAccuracyPct(res.analytics.diagnosticAccuracyPct);
    } catch {
      // ignore cleanly on shell header
    }
  }, []);

  useEffect(() => {
    sync();
    window.addEventListener("drishai:training-updated", sync);
    return () => window.removeEventListener("drishai:training-updated", sync);
  }, [pathname, sync]);

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] antialiased selection:bg-teal-100 selection:text-teal-900">
      {/* Subtle clinical disclaimer */}
      <div className="border-b border-slate-200/80 bg-slate-100/80 px-4 py-1.5 text-center text-[11px] font-medium tracking-wide text-slate-600">
        <span className="inline-flex items-center gap-1.5">
          <ShieldCheck size={12} className="text-teal-700" />
          For educational and research simulation only — DrishAI is not a certified medical diagnostic device.
        </span>
      </div>

      {/* Top clinical header */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/85">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          {/* Brand & Lab Title */}
          <div className="flex items-center gap-3">
            <Link
              href="/training"
              className="flex items-center gap-2 text-slate-900 transition-opacity hover:opacity-80"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-teal-200 bg-teal-50 text-teal-700">
                <Eye size={15} strokeWidth={2} />
              </span>
              <span className="font-sans text-sm font-semibold tracking-tight text-slate-900">
                DrishAI
              </span>
            </Link>
            <span className="h-4 w-px bg-slate-200" aria-hidden="true" />
            <span className="font-mono text-[11px] font-medium uppercase tracking-wider text-teal-800">
              Clinical Training Lab
            </span>
          </div>

          {/* Primary Module Navigation */}
          <nav
            aria-label="Training modules"
            className="order-3 flex w-full items-center gap-1 overflow-x-auto pb-1 lg:order-2 lg:w-auto lg:pb-0"
          >
            {NAV_ITEMS.map((item) => {
              const active = item.exact
                ? pathname === item.href
                : pathname.startsWith(item.href);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                    active
                      ? "bg-slate-900 text-white shadow-sm"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  }`}
                >
                  <Icon size={13.5} />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* Right Level Indicator & Exit */}
          <div className="order-2 flex items-center gap-2.5 lg:order-3">
            <div className="hidden items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs sm:flex">
              <span className="h-1.5 w-1.5 rounded-full bg-teal-600" />
              <span className="font-medium text-slate-700">{LEVEL_BADGES[currentLevel]}</span>
              {accuracyPct !== null && (
                <>
                  <span className="text-slate-300">·</span>
                  <span className="font-mono text-[11px] font-semibold tabular-nums text-teal-700">
                    {accuracyPct}% acc
                  </span>
                </>
              )}
            </div>

            <Link
              href="/patient/scan"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900"
            >
              <ArrowLeft size={13} />
              <span>Screening App</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6">{children}</main>
    </div>
  );
}
