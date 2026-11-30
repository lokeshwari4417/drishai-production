"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Sun, Moon, Home, ScanEye, GraduationCap, Stethoscope, Building2, History } from "lucide-react";

const WORKSPACE_LABELS: Record<string, string> = {
  PATIENT: "Retinal Screening",
  DOCTOR: "Clinician Workspace",
  NGO: "Community Camp",
  ADMIN: "Operations",
};

export default function DashboardNav({
  name,
  role,
}: {
  name?: string;
  role: string;
}) {
  const [theme, setTheme] = useState<"light" | "dark">("light");

  useEffect(() => {
    const savedTheme = localStorage.getItem("theme") as "light" | "dark" | null;
    const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    const activeTheme = savedTheme || (prefersDark ? "dark" : "light");

    setTheme(activeTheme);
    if (activeTheme === "dark") {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
  }, []);

  const toggleTheme = () => {
    const nextTheme = theme === "light" ? "dark" : "light";
    setTheme(nextTheme);
    localStorage.setItem("theme", nextTheme);
    if (nextTheme === "dark") {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
  };

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 px-4 sm:px-6 py-3.5 backdrop-blur dark:bg-slate-900/95 dark:border-slate-800 transition-colors duration-200 print:hidden">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4">
        <div className="flex items-center gap-5 min-w-0">
          <Link href="/" className="flex items-center gap-2.5 shrink-0">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-brand-600 to-secondary-600 text-xs font-bold text-white shadow-sm">
              D
            </span>
            <span className="font-display text-xl italic tracking-tight text-brand-700 dark:text-brand-400">
              Drish<span className="not-italic font-bold">AI</span>
            </span>
          </Link>

          <span className="hidden sm:inline-flex rounded-full border border-brand-200/80 bg-brand-50 px-2.5 py-0.5 text-[11px] font-semibold text-brand-700 dark:border-brand-800 dark:bg-brand-950/60 dark:text-brand-300">
            {WORKSPACE_LABELS[role] ?? name ?? "Workspace"}
          </span>

          <nav className="hidden lg:flex items-center gap-5 text-xs font-semibold text-slate-600 dark:text-slate-300">
            <Link href="/" className="flex items-center gap-1.5 hover:text-brand-600 transition-colors">
              <Home size={13} />
              Overview
            </Link>
            <Link href="/patient/scan" className="flex items-center gap-1.5 hover:text-brand-600 transition-colors">
              <ScanEye size={13} />
              Quick Scan
            </Link>
            <Link href="/patient/history" className="flex items-center gap-1.5 hover:text-brand-600 transition-colors">
              <History size={13} />
              History
            </Link>
            <Link href="/doctor" className="flex items-center gap-1.5 hover:text-brand-600 transition-colors">
              <Stethoscope size={13} />
              Doctor View
            </Link>
            <Link href="/ngo" className="flex items-center gap-1.5 hover:text-brand-600 transition-colors">
              <Building2 size={13} />
              NGO Camps
            </Link>
            <Link href="/training" className="flex items-center gap-1.5 text-secondary-700 hover:text-secondary-600 dark:text-secondary-400 transition-colors">
              <GraduationCap size={14} />
              Training Lab
            </Link>
          </nav>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <Link
            href="/training"
            className="lg:hidden rounded-lg border border-brand-200 bg-brand-50 px-2.5 py-1.5 text-xs font-semibold text-brand-700 dark:border-slate-700 dark:bg-slate-800 dark:text-brand-300"
          >
            Training Lab
          </Link>

          <button
            type="button"
            onClick={toggleTheme}
            className="rounded-xl border border-slate-200/80 p-2 text-slate-500 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800 transition-colors"
            title={theme === "light" ? "Switch to Dark Mode" : "Switch to Light Mode"}
            aria-label="Toggle Theme"
          >
            {theme === "light" ? <Moon size={16} /> : <Sun size={16} />}
          </button>

          <Link
            href="/"
            className="btn-secondary !px-3 !py-1.5 text-xs"
            title="Return to Main Dashboard"
          >
            <Home size={13} />
            <span className="hidden sm:inline">Main Dashboard</span>
          </Link>
        </div>
      </div>
    </header>
  );
}
