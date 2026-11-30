"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Users,
  HeartPulse,
  ScanLine,
  Send,
  ListRestart,
  ArrowRight,
  TrendingUp,
  Activity,
  BarChart3,
} from "lucide-react";
import { useToast } from "@/components/toast";
import { DR_STAGES } from "@/lib/dr-stages";

interface AnalyticsData {
  dbConnected: boolean;
  summary: {
    users: number;
    patients: number;
    screenings: number;
    referredScreenings: number;
  };
  rolesDistribution: Record<string, number>;
  severityBreakdown: Record<string, number>;
  recentActivities: Array<{
    id: string;
    action: string;
    details: string | null;
    createdAt: string;
    user: { name: string; email: string };
  }>;
}

export default function AdminDashboardHome() {
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { error: toastError } = useToast();

  async function fetchAnalytics() {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch("/api/admin/analytics");
      if (!res.ok) throw new Error("Failed to load analytics");
      const json = await res.json();
      setData(json);
    } catch {
      setError("Failed to load clinical operations analytics.");
      toastError("Error loading operations analytics.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchAnalytics();
  }, []);

  if (loading) {
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-brand-200 border-t-brand-600" />
        <p className="text-sm text-neutral-500">Loading clinical operations analytics...</p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-center text-red-800">
        <p className="font-semibold">{error || "Unable to load analytics"}</p>
        <button onClick={fetchAnalytics} className="btn-primary mt-4">
          Try Again
        </button>
      </div>
    );
  }

  const totalSeverities = Object.values(data.severityBreakdown).reduce((a, b) => a + b, 0);

  const STATS = [
    { icon: Users, label: "Care Directory", value: data.summary.users, color: "bg-brand-50 text-brand-700" },
    { icon: HeartPulse, label: "Patients Registered", value: data.summary.patients, color: "bg-emerald-50 text-emerald-700" },
    { icon: ScanLine, label: "Total Screenings", value: data.summary.screenings, color: "bg-sky-50 text-sky-700" },
    { icon: Send, label: "Specialist Referrals", value: data.summary.referredScreenings, color: "bg-indigo-50 text-indigo-700" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-neutral-900">
            Clinical Operations &amp; Screening Analytics
          </h1>
          <p className="text-sm text-neutral-500">
            Overview of patients screened, DR severity distribution, specialist referrals, and directory roles.
          </p>
        </div>
        <button onClick={fetchAnalytics} className="btn-secondary flex items-center gap-1.5 self-start sm:self-center">
          <ListRestart size={15} />
          Refresh
        </button>
      </div>

      {!data.dbConnected && (
        <div className="rounded-xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-sm text-amber-900">
          On-device mode active: MySQL storage is not connected on this machine, so database counters show 0 while client-side AI screening and Training Lab run normally.
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {STATS.map((s) => (
          <div key={s.label} className="card-interactive p-6">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-neutral-500">{s.label}</p>
              <div className={`flex h-9 w-9 items-center justify-center rounded-lg ${s.color}`}>
                <s.icon size={18} />
              </div>
            </div>
            <p className="mt-4 font-mono text-3xl font-semibold text-neutral-900">
              {s.value}
            </p>
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-1">
          <div className="card">
            <h2 className="font-display text-lg font-semibold text-neutral-900 flex items-center gap-2">
              <TrendingUp size={18} className="text-brand-600" />
              Directory Roles
            </h2>
            <div className="mt-4 space-y-3">
              {Object.keys(data.rolesDistribution).length === 0 ? (
                <p className="text-sm text-neutral-400">No database role counts available.</p>
              ) : (
                Object.entries(data.rolesDistribution).map(([role, count]) => {
                  const percentage = data.summary.users > 0 ? Math.round((count / data.summary.users) * 100) : 0;
                  return (
                    <div key={role} className="space-y-1">
                      <div className="flex justify-between text-xs font-semibold text-neutral-700">
                        <span>{role}</span>
                        <span>{count} ({percentage}%)</span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-neutral-100">
                        <div className="h-full rounded-full bg-brand-600" style={{ width: `${percentage}%` }} />
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          <div className="card">
            <h2 className="font-display text-lg font-semibold text-neutral-900 flex items-center gap-2">
              <BarChart3 size={18} className="text-emerald-600" />
              DR Stage Distribution
            </h2>
            <div className="mt-4 space-y-3">
              {DR_STAGES.map((stage) => {
                const count = data.severityBreakdown[stage.key] ?? 0;
                const pct = totalSeverities > 0 ? Math.round((count / totalSeverities) * 100) : 0;
                return (
                  <div key={stage.key} className="space-y-1">
                    <div className="flex justify-between text-xs font-medium text-neutral-700">
                      <span>{stage.label}</span>
                      <span className="font-mono">{count} ({pct}%)</span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-neutral-100">
                      <div className="h-full rounded-full bg-secondary-500" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className="lg:col-span-2 space-y-6">
          <div className="card">
            <div className="flex items-center justify-between border-b border-neutral-100 pb-3">
              <h2 className="font-display text-lg font-semibold text-neutral-900 flex items-center gap-2">
                <Activity size={18} className="text-brand-600" />
                Recent Clinical Activity
              </h2>
            </div>
            <div className="mt-4 divide-y divide-neutral-100">
              {data.recentActivities.length === 0 ? (
                <p className="py-6 text-center text-sm text-neutral-400">
                  No recent clinical database events recorded yet.
                </p>
              ) : (
                data.recentActivities.map((act) => (
                  <div key={act.id} className="py-3 flex flex-col gap-1 first:pt-0 last:pb-0">
                    <div className="flex justify-between items-start">
                      <span className="rounded bg-brand-50 px-2 py-0.5 text-xs font-semibold text-brand-700">
                        {act.action}
                      </span>
                      <span className="text-[10px] text-neutral-400 font-mono">
                        {new Date(act.createdAt).toLocaleString()}
                      </span>
                    </div>
                    <p className="text-sm font-medium text-neutral-800">{act.details}</p>
                    <p className="text-xs text-neutral-400">{act.user.name}</p>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="card">
            <h2 className="font-display text-lg font-semibold text-neutral-900">Clinical Operations Tools</h2>
            <p className="mt-1 text-sm text-neutral-500">
              Access clinician directories, specialist triage queues, or diagnostic training modules directly.
            </p>
            <div className="mt-5 grid gap-4 sm:grid-cols-3">
              <Link href="/admin/users" className="card-interactive flex items-center justify-between p-4">
                <div>
                  <p className="font-semibold text-sm text-neutral-900">Clinic Directory</p>
                  <p className="text-xs text-neutral-500 mt-1">Manage team roles</p>
                </div>
                <ArrowRight size={16} className="text-brand-600" />
              </Link>
              <Link href="/doctor/triage" className="card-interactive flex items-center justify-between p-4">
                <div>
                  <p className="font-semibold text-sm text-neutral-900">Priority Triage</p>
                  <p className="text-xs text-neutral-500 mt-1">Severity-sorted queue</p>
                </div>
                <ArrowRight size={16} className="text-brand-600" />
              </Link>
              <Link href="/training" className="card-interactive flex items-center justify-between p-4">
                <div>
                  <p className="font-semibold text-sm text-neutral-900">Training Lab</p>
                  <p className="text-xs text-neutral-500 mt-1">DR case simulations</p>
                </div>
                <ArrowRight size={16} className="text-brand-600" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
