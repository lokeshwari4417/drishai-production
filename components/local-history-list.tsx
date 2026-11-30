"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { readLocalScreenings, type LocalSavedScreening } from "@/lib/local-screenings";
import SeverityBadge from "@/components/severity-badge";
import { CareCompanionMascot } from "@/components/mascots/drishai-mascots";

export default function LocalHistoryList({ hasDbScans }: { hasDbScans: boolean }) {
  const [items, setItems] = useState<LocalSavedScreening[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setItems(readLocalScreenings());
    setLoaded(true);
  }, []);

  if (!loaded) return null;

  if (items.length === 0 && !hasDbScans) {
    return (
      <div className="card mt-6 flex flex-col items-center justify-center py-10 text-center">
        <CareCompanionMascot size="lg" />
        <h2 className="mt-4 font-display text-xl text-slate-900 dark:text-white">
          No screenings recorded yet
        </h2>
        <p className="mt-1.5 max-w-md text-sm text-slate-500">
          Upload or capture a retinal fundus scan to run on-device diabetic retinopathy screening and track results here.
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-3">
          <Link href="/patient/scan" className="btn-primary">
            Start First Retinal Scan
          </Link>
          <button
            type="button"
            onClick={() => window.dispatchEvent(new CustomEvent("drishai:open-chatbot"))}
            className="btn-secondary"
          >
            Ask Dr. AI How It Works
          </button>
        </div>
      </div>
    );
  }

  if (items.length === 0) return null;

  return (
    <div className="mt-6 space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
          Saved On This Browser ({items.length})
        </h2>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((item) => (
          <div key={item.id} className="card-interactive space-y-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={item.imageDataUrl}
              alt="Saved retinal scan"
              className="h-36 w-full rounded-xl border border-slate-200 object-cover"
            />
            <div className="flex items-center justify-between gap-2">
              <SeverityBadge stageKey={item.stageKey as any} />
              <span className="font-mono text-xs text-slate-500">
                {Math.round(item.confidence * 100)}%
              </span>
            </div>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300 line-clamp-2">
              {item.recommendation}
            </p>
            <div className="flex items-center justify-between text-[11px] text-slate-400">
              <span>{item.eyeSide === "LEFT" ? "Left Eye (OS)" : "Right Eye (OD)"}</span>
              <span>{new Date(item.createdAt).toLocaleDateString()}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
