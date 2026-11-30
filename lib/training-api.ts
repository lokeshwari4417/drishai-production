"use client";

import type {
  TrainingCase,
  BlindTrainingCase,
  TrainingStageId,
} from "@/lib/training-cases";
import type {
  SubmittedUserAnnotation,
  LesionEvaluationResult,
  ServerProgressAnalytics,
  DiagnosticSessionRecord,
  DiagnosticSessionSummary,
} from "@/lib/training-server-store";

export function notifyTrainingUpdated() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("drishai:training-updated"));
  }
}

export async function fetchTrainingProgress(simulateError = false): Promise<{
  persistenceMode: string;
  mysqlNote: string;
  analytics: ServerProgressAnalytics;
}> {
  const res = await fetch(
    `/api/training/progress${simulateError ? "?simulateError=1" : ""}`,
    { cache: "no-store" }
  );
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error ?? "Failed to fetch training progress");
  }
  return res.json();
}

export async function updateTrainingProgressSettings(patch: {
  passingThreshold?: number;
  minCasesPerStage?: number;
  instructorUnlockAll?: boolean;
  toggleLearningTopicId?: string;
}): Promise<{ analytics: ServerProgressAnalytics }> {
  const res = await fetch("/api/training/progress", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(patch),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error ?? "Failed to update training settings");
  }
  const data = await res.json();
  notifyTrainingUpdated();
  return data;
}

export async function resetServerTrainingProgress(): Promise<{
  analytics: ServerProgressAnalytics;
}> {
  const res = await fetch("/api/training/progress", { method: "DELETE" });
  if (!res.ok) throw new Error("Failed to reset training progress");
  const data = await res.json();
  notifyTrainingUpdated();
  return data;
}

export async function fetchTrainingCases(params: {
  stage?: TrainingStageId;
  module?: "spot" | "blind";
  blind?: boolean;
  simulateError?: boolean;
}): Promise<{
  cases: (TrainingCase | BlindTrainingCase)[];
}> {
  const qs = new URLSearchParams();
  if (params.stage) qs.set("stage", String(params.stage));
  if (params.module) qs.set("module", params.module);
  if (params.blind) qs.set("blind", "true");
  if (params.simulateError) qs.set("simulateError", "1");

  const res = await fetch(`/api/training/cases?${qs.toString()}`, {
    cache: "no-store",
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error ?? "Failed to fetch training cases");
  }
  return res.json();
}

export async function submitLesionAnnotations(payload: {
  caseId: string;
  annotations: SubmittedUserAnnotation[];
  declaredNormal: boolean;
  aiGrade?: 0 | 1 | 2 | 3 | 4 | null;
  aiConfidence?: number | null;
  aiIsMock?: boolean;
}): Promise<{
  evaluation: LesionEvaluationResult;
  revealedCase: TrainingCase;
  analytics: ServerProgressAnalytics;
}> {
  const res = await fetch("/api/training/lesion-annotations", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error ?? "Failed to submit lesion annotations");
  }
  const data = await res.json();
  notifyTrainingUpdated();
  return data;
}

export async function submitBlindDiagnosis(payload: {
  caseId: string;
  userGrade: 0 | 1 | 2 | 3 | 4;
  aiGrade?: 0 | 1 | 2 | 3 | 4 | null;
  aiConfidence?: number | null;
  aiIsMock?: boolean;
  sessionId?: string;
}): Promise<{
  revealedCase: TrainingCase;
  evaluation: {
    userGrade: number;
    groundTruthGrade: number;
    groundTruthLabel: string;
    userCorrect: boolean;
    aiCorrect: boolean | null;
    gradeDelta: number;
    referableMatch: boolean;
  };
  analytics: ServerProgressAnalytics;
}> {
  const res = await fetch("/api/training/submit", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error ?? "Failed to submit diagnosis");
  }
  const data = await res.json();
  notifyTrainingUpdated();
  return data;
}

export async function createFiveCaseSession(level: TrainingStageId | "all"): Promise<{
  session: DiagnosticSessionRecord;
  cases: BlindTrainingCase[];
}> {
  const res = await fetch("/api/training/session", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ level }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error ?? "Failed to create diagnostic session");
  }
  return res.json();
}

export async function fetchDiagnosticSession(sessionId: string): Promise<{
  session: DiagnosticSessionRecord;
  cases: (TrainingCase | BlindTrainingCase)[];
}> {
  const res = await fetch(`/api/training/session/${encodeURIComponent(sessionId)}`, {
    cache: "no-store",
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error ?? "Failed to load diagnostic session");
  }
  return res.json();
}

export async function completeDiagnosticSession(sessionId: string): Promise<{
  session: DiagnosticSessionRecord;
  summary: DiagnosticSessionSummary;
  analytics: ServerProgressAnalytics;
}> {
  const res = await fetch(
    `/api/training/session/${encodeURIComponent(sessionId)}/complete`,
    { method: "POST" }
  );
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error ?? "Failed to complete diagnostic session");
  }
  const data = await res.json();
  notifyTrainingUpdated();
  return data;
}
