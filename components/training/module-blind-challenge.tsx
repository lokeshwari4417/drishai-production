"use client";

import { useEffect, useMemo, useRef, useState, useCallback } from "react";
import { useSearchParams } from "next/navigation";
import {
  CheckCircle2,
  AlertCircle,
  Lock,
  ArrowRight,
  RotateCcw,
  ShieldAlert,
  EyeOff,
  HelpCircle,
  ClipboardCheck,
  RefreshCw,
} from "lucide-react";
import RetinalViewer from "@/components/training/retinal-viewer";
import AiExplanationPanel from "@/components/training/ai-explanation-panel";
import { runDetailedInference, type DetailedInferenceResult } from "@/lib/ai-inference";
import { DR_STAGES } from "@/lib/dr-stages";
import {
  TRAINING_STAGES,
  LESION_BY_ID,
  type BlindTrainingCase,
  type TrainingCase,
  type TrainingStageId,
} from "@/lib/training-cases";
import {
  fetchTrainingProgress,
  fetchTrainingCases,
  createFiveCaseSession,
  fetchDiagnosticSession,
  submitBlindDiagnosis,
  completeDiagnosticSession,
} from "@/lib/training-api";
import type {
  DiagnosticSessionRecord,
  DiagnosticSessionSummary,
  ServerProgressAnalytics,
} from "@/lib/training-server-store";

const ICDR_GRADE_CRITERIA: { grade: 0 | 1 | 2 | 3 | 4; title: string; cue: string }[] = [
  { grade: 0, title: "No Diabetic Retinopathy", cue: "No diabetic retinal lesions visible" },
  { grade: 1, title: "Mild NPDR", cue: "Microaneurysms only" },
  { grade: 2, title: "Moderate NPDR", cue: "More than MA alone, less than Severe NPDR" },
  { grade: 3, title: "Severe NPDR", cue: "4-2-1 rule: multi-quadrant hemorrhages / CWS / IRMA" },
  { grade: 4, title: "Proliferative DR", cue: "Neovascularization (NVD / NVE) or vitreous hemorrhage" },
];

export default function ModuleBlindChallenge() {
  const searchParams = useSearchParams();
  const initialStageParam = Number(searchParams.get("stage"));
  const urlSessionId = searchParams.get("session");

  const [analytics, setAnalytics] = useState<ServerProgressAnalytics | null>(null);
  const [examMode, setExamMode] = useState<"five_case_session" | "practice">("five_case_session");
  const [selectedLevel, setSelectedLevel] = useState<TrainingStageId | "all">(
    initialStageParam === 1 || initialStageParam === 2 || initialStageParam === 3
      ? initialStageParam
      : "all"
  );

  // Active 5-case session or practice cases
  const [session, setSession] = useState<DiagnosticSessionRecord | null>(null);
  const [sessionCases, setSessionCases] = useState<(BlindTrainingCase | TrainingCase)[]>([]);
  const [caseIndex, setCaseIndex] = useState(0);
  const [sessionSummary, setSessionSummary] = useState<DiagnosticSessionSummary | null>(null);
  const [reviewCaseId, setReviewCaseId] = useState<string | null>(null);

  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState<string | null>(null);

  // Per-case diagnostic state
  const [selectedGrade, setSelectedGrade] = useState<0 | 1 | 2 | 3 | 4 | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [revealedCase, setRevealedCase] = useState<TrainingCase | null>(null);
  const [evaluation, setEvaluation] = useState<{
    userGrade: number;
    groundTruthGrade: number;
    groundTruthLabel: string;
    userCorrect: boolean;
    aiCorrect: boolean | null;
    gradeDelta: number;
    referableMatch: boolean;
  } | null>(null);
  const [hintIndex, setHintIndex] = useState(-1);

  const [showClinicalAnnotations, setShowClinicalAnnotations] = useState(false);
  const [showGradCam, setShowGradCam] = useState(false);

  const loadedImgRef = useRef<HTMLImageElement | null>(null);
  const [aiResult, setAiResult] = useState<DetailedInferenceResult | null>(null);
  const [aiStatus, setAiStatus] = useState<"idle" | "running" | "done" | "error">("idle");

  const startSession = useCallback(async (level: TrainingStageId | "all") => {
    setLoading(true);
    setApiError(null);
    setSessionSummary(null);
    setReviewCaseId(null);
    try {
      const [progRes, sessRes] = await Promise.all([
        fetchTrainingProgress(),
        createFiveCaseSession(level),
      ]);
      setAnalytics(progRes.analytics);
      setSession(sessRes.session);
      setSessionCases(sessRes.cases);
      setCaseIndex(0);
      if (typeof window !== "undefined") {
        window.sessionStorage.setItem("drishai_active_session_id", sessRes.session.id);
      }
    } catch (err: any) {
      setApiError(err.message || "Failed to initialize 5-case diagnostic session.");
    } finally {
      setLoading(false);
    }
  }, []);

  const loadPracticeCases = useCallback(async (stage: TrainingStageId) => {
    setLoading(true);
    setApiError(null);
    setSession(null);
    setSessionSummary(null);
    try {
      const [progRes, casesRes] = await Promise.all([
        fetchTrainingProgress(),
        fetchTrainingCases({ module: "blind", stage, blind: true }),
      ]);
      setAnalytics(progRes.analytics);
      setSessionCases(casesRes.cases);
      setCaseIndex(0);
    } catch (err: any) {
      setApiError(err.message || "Failed to load practice cases.");
    } finally {
      setLoading(false);
    }
  }, []);

  // Initial load: resume active session if present or create a new 5-case session
  useEffect(() => {
    let active = true;
    const init = async () => {
      try {
        const progRes = await fetchTrainingProgress();
        if (!active) return;
        setAnalytics(progRes.analytics);

        const savedId =
          urlSessionId ||
          (typeof window !== "undefined"
            ? window.sessionStorage.getItem("drishai_active_session_id")
            : null);

        if (savedId) {
          try {
            const existing = await fetchDiagnosticSession(savedId);
            if (!active) return;
            setSession(existing.session);
            setSessionCases(existing.cases);
            if (existing.session.status === "completed" && existing.session.summary) {
              setSessionSummary(existing.session.summary);
            } else {
              const firstUnanswered = existing.cases.findIndex(
                (c) => !existing.session.answers.some((a) => a.caseId === c.id)
              );
              setCaseIndex(firstUnanswered >= 0 ? firstUnanswered : 0);
            }
            setLoading(false);
            return;
          } catch {
            // Fall through to create fresh session
          }
        }

        await startSession(selectedLevel);
      } catch (err: any) {
        if (active) {
          setApiError(err.message || "Could not connect to training backend.");
          setLoading(false);
        }
      }
    };
    init();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const activeCase = sessionCases[caseIndex] ?? null;

  const resetPerCaseUi = useCallback(() => {
    setSelectedGrade(null);
    setSubmitting(false);
    setSubmitError(null);
    setRevealedCase(null);
    setEvaluation(null);
    setHintIndex(-1);
    setShowClinicalAnnotations(false);
    setShowGradCam(false);
    setAiResult(null);
    setAiStatus("idle");
  }, []);

  useEffect(() => {
    resetPerCaseUi();
  }, [activeCase?.id, caseIndex, resetPerCaseUi]);

  const handleImageLoaded = useCallback((img: HTMLImageElement) => {
    loadedImgRef.current = img;
  }, []);

  const handleSubmitDiagnosis = useCallback(async () => {
    if (!activeCase || selectedGrade === null || revealedCase || submitting) return;

    setSubmitting(true);
    setSubmitError(null);

    let liveInference: DetailedInferenceResult | null = null;
    if (loadedImgRef.current) {
      setAiStatus("running");
      try {
        liveInference = await runDetailedInference(loadedImgRef.current, {
          computeGradCam: true,
        });
        setAiResult(liveInference);
        setAiStatus(liveInference.isMock ? "error" : "done");
      } catch (err) {
        console.error(err);
        setAiStatus("error");
      }
    }

    try {
      const res = await submitBlindDiagnosis({
        caseId: activeCase.id,
        userGrade: selectedGrade,
        aiGrade: liveInference && !liveInference.isMock ? liveInference.grade : null,
        aiConfidence: liveInference && !liveInference.isMock ? liveInference.confidence : null,
        aiIsMock: liveInference?.isMock ?? false,
        sessionId: session?.id,
      });

      setRevealedCase(res.revealedCase);
      setEvaluation(res.evaluation);
      setAnalytics(res.analytics);
      setShowClinicalAnnotations(res.revealedCase.annotations.length > 0);
      setShowGradCam(Boolean(liveInference?.gradCam));
    } catch (err: any) {
      setSubmitError(err.message || "Diagnostic submission failed.");
    } finally {
      setSubmitting(false);
    }
  }, [activeCase, selectedGrade, revealedCase, submitting, session?.id]);

  // Keyboard shortcuts 0-4 + Enter
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return;
      if (revealedCase || sessionSummary) return;

      if (["0", "1", "2", "3", "4"].includes(e.key)) {
        setSelectedGrade(Number(e.key) as 0 | 1 | 2 | 3 | 4);
      } else if (e.key === "Enter" && selectedGrade !== null) {
        e.preventDefault();
        handleSubmitDiagnosis();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [revealedCase, sessionSummary, selectedGrade, handleSubmitDiagnosis]);

  const handleAdvance = async () => {
    if (examMode === "five_case_session" && session) {
      if (caseIndex + 1 < sessionCases.length) {
        setCaseIndex((idx) => idx + 1);
      } else {
        setSubmitting(true);
        try {
          const completed = await completeDiagnosticSession(session.id);
          setSession(completed.session);
          setSessionSummary(completed.summary);
          setAnalytics(completed.analytics);
          // Refresh revealed cases for post-session review
          const fullSess = await fetchDiagnosticSession(session.id);
          setSessionCases(fullSess.cases);
          if (typeof window !== "undefined") {
            window.sessionStorage.removeItem("drishai_active_session_id");
          }
        } catch (err: any) {
          setSubmitError(err.message || "Could not finalize session summary.");
        } finally {
          setSubmitting(false);
        }
      }
    } else {
      setCaseIndex((idx) => (idx + 1 < sessionCases.length ? idx + 1 : 0));
    }
  };

  if (loading && !activeCase && !sessionSummary) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-12 text-center">
        <div className="mx-auto h-6 w-6 animate-spin rounded-full border-2 border-slate-200 border-t-teal-700" />
        <p className="mt-3 text-sm text-slate-600">Preparing blind diagnostic simulator…</p>
      </div>
    );
  }

  if (apiError) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50/70 p-8 text-center">
        <p className="text-sm font-semibold text-red-900">{apiError}</p>
        <button
          type="button"
          onClick={() => startSession(selectedLevel)}
          className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800"
        >
          <RefreshCw size={13} />
          Retry Connection
        </button>
      </div>
    );
  }

  // ---------------------------------------------------------------
  // FIVE-CASE SESSION COMPLETION SUMMARY & CONFUSION MATRIX VIEW
  // ---------------------------------------------------------------
  if (sessionSummary && session) {
    const reviewedCase = reviewCaseId
      ? (sessionCases.find((c) => c.id === reviewCaseId) as TrainingCase | undefined)
      : undefined;
    const reviewedOutcome = reviewCaseId
      ? session.answers.find((a) => a.caseId === reviewCaseId)
      : undefined;

    return (
      <div className="space-y-6">
        <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 md:flex-row md:items-end">
          <div>
            <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-teal-700">
              MODULE 02 — SESSION COMPLETE
            </span>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
              Five-Case Diagnostic Performance Summary
            </h1>
            <p className="mt-1 text-xs text-slate-500">
              Session ID: <span className="font-mono">{session.id}</span> · Completed{" "}
              {session.completedAt ? new Date(session.completedAt).toLocaleString() : ""}
            </p>
          </div>

          <button
            type="button"
            onClick={() => startSession(selectedLevel)}
            className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800"
          >
            <RotateCcw size={13.5} />
            <span>Start New 5-Case Session</span>
          </button>
        </div>

        {/* Summary KPI Strip */}
        <div className="grid divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          <div className="p-5">
            <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
              Total Correct Answers
            </p>
            <p className="mt-2 font-mono text-2xl font-semibold text-slate-900">
              {sessionSummary.totalCorrect} / {sessionSummary.totalCases}
            </p>
          </div>
          <div className="p-5">
            <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
              Your Diagnostic Accuracy
            </p>
            <p className="mt-2 font-mono text-2xl font-semibold text-teal-800">
              {sessionSummary.userAccuracyPct}%
            </p>
          </div>
          <div className="p-5">
            <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
              AI Diagnostic Accuracy
            </p>
            <p className="mt-2 font-mono text-2xl font-semibold text-slate-800">
              {sessionSummary.aiAccuracyPct !== null
                ? `${sessionSummary.aiAccuracyPct}%`
                : "Unavailable"}
            </p>
          </div>
        </div>

        {/* 5x5 Confusion Matrix + Grade-Wise Performance */}
        <div className="grid gap-6 lg:grid-cols-2">
          {/* 5x5 Confusion Matrix */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <h2 className="text-sm font-semibold text-slate-900">
              5×5 Confusion Matrix (Ground Truth vs. Your Grade)
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Rows represent verified clinical ground truth; columns represent your submitted grade.
            </p>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full border-collapse text-center font-mono text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] text-slate-500">
                    <th className="py-2 pr-2 text-left font-medium">Truth \ You</th>
                    {[0, 1, 2, 3, 4].map((g) => (
                      <th key={g} className="px-2 py-2 font-semibold text-slate-700">
                        G{g}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {sessionSummary.confusionMatrix.map((row, truthG) => (
                    <tr key={truthG}>
                      <td className="py-2 pr-2 text-left font-semibold text-slate-700">
                        Grade {truthG}
                      </td>
                      {row.map((val, predG) => {
                        const isDiag = truthG === predG;
                        return (
                          <td
                            key={predG}
                            className={`rounded-sm px-2 py-2 font-semibold ${
                              val > 0
                                ? isDiag
                                  ? "bg-emerald-50 text-emerald-800"
                                  : "bg-amber-50 text-amber-900"
                                : "text-slate-300"
                            }`}
                          >
                            {val}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Grade-Wise Performance */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <h2 className="text-sm font-semibold text-slate-900">Grade-Wise Performance</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Accuracy breakdown across the five ICDR diabetic retinopathy grades
            </p>

            <div className="mt-4 space-y-3">
              {sessionSummary.gradeWisePerformance.map((g) => (
                <div key={g.grade} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-800">
                      Grade {g.grade} · {g.label}
                    </span>
                    <span className="font-mono text-slate-600">
                      {g.total > 0 ? `${g.correct}/${g.total} (${g.accuracyPct}%)` : "Not tested"}
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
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
          </div>
        </div>

        {/* Case-by-Case Review Ledger (highlights cases requiring improvement) */}
        <div className="rounded-xl border border-slate-200 bg-white shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Completed Cases &amp; Cases Requiring Improvement
              </h2>
              <p className="text-xs text-slate-500">
                Select any case below to inspect the retinal scan and clinical rationale
              </p>
            </div>
            <span className="font-mono text-xs text-amber-800">
              {sessionSummary.casesNeedingImprovement.length} to review
            </span>
          </div>

          <div className="divide-y divide-slate-100">
            {session.answers.map((ans) => (
              <div
                key={ans.caseId}
                className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-xs hover:bg-slate-50"
              >
                <div className="flex items-center gap-3">
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                      ans.userCorrect
                        ? "bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200"
                        : "bg-amber-50 text-amber-800 ring-1 ring-amber-200"
                    }`}
                  >
                    {ans.userCorrect ? "Correct" : `Needs Review (Δ${ans.gradeDelta})`}
                  </span>
                  <span className="font-mono font-semibold text-slate-900">{ans.caseCode}</span>
                  <span className="text-slate-700">{ans.caseTitle}</span>
                </div>

                <div className="flex items-center gap-4">
                  <span className="font-mono text-slate-600">
                    You: G{ans.userGrade} · AI:{" "}
                    {ans.aiGrade !== null ? `G${ans.aiGrade}` : "N/A"} · Truth: G
                    {ans.groundTruthGrade}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setReviewCaseId((prev) => (prev === ans.caseId ? null : ans.caseId))
                    }
                    className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                  >
                    {reviewCaseId === ans.caseId ? "Hide" : "Review Case"}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Inline Case Reviewer when clicked */}
        {reviewedCase && reviewedOutcome && (
          <div className="space-y-4">
            <RetinalViewer
              imagePath={reviewedCase.imagePath}
              caseCode={reviewedCase.caseCode}
              title={reviewedCase.title}
              eyeSide={reviewedCase.eyeSide}
              fieldOfView={reviewedCase.fieldOfView}
              resolutionLabel={reviewedCase.resolutionLabel}
              sourceCredit={reviewedCase.sourceCredit}
              license={reviewedCase.license}
              toolMode="pan"
              clinicalAnnotations={reviewedCase.annotations}
              allowClinicalAnnotations={reviewedCase.annotations.length > 0}
              showClinicalAnnotations={reviewedCase.annotations.length > 0}
              onToggleClinicalAnnotations={() => {}}
            />
            <AiExplanationPanel
              trainingCase={reviewedCase}
              aiResult={null}
              aiStatus={reviewedOutcome.aiGrade === null ? "error" : "idle"}
              userGrade={reviewedOutcome.userGrade}
            />
          </div>
        )}
      </div>
    );
  }

  if (!activeCase) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
        <p className="text-sm text-slate-600">No blind challenge cases available.</p>
      </div>
    );
  }

  const submitted = Boolean(revealedCase && evaluation);
  const visibleLesionTypes = revealedCase
    ? Array.from(new Set(revealedCase.annotations.map((a) => LESION_BY_ID[a.category].name)))
    : [];

  return (
    <div className="space-y-5">
      {/* Header & Session Controls */}
      <div className="flex flex-col justify-between gap-3 border-b border-slate-200 pb-4 lg:flex-row lg:items-center">
        <div>
          <div className="flex items-center gap-2">
            <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-cyan-800">
              MODULE 02 — HUMAN VS AI
            </span>
            <span className="text-slate-300">·</span>
            <span className="font-mono text-[11px] text-slate-500">
              {examMode === "five_case_session"
                ? `5-Case Exam · Case ${caseIndex + 1} of ${sessionCases.length}`
                : `Practice Case ${activeCase.caseCode}`}
            </span>
          </div>
          <h1 className="mt-0.5 text-xl font-semibold tracking-tight text-slate-900">
            {revealedCase
              ? revealedCase.title
              : `Blind Case ${activeCase.caseCode} — Grade Concealed`}
          </h1>
        </div>

        {/* Mode & Level Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5">
            <button
              type="button"
              onClick={() => {
                setExamMode("five_case_session");
                startSession(selectedLevel);
              }}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                examMode === "five_case_session"
                  ? "bg-slate-900 text-white"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              5-Case Exam
            </button>
            <button
              type="button"
              onClick={() => {
                setExamMode("practice");
                const st: TrainingStageId =
                  selectedLevel === "all" ? 1 : selectedLevel;
                loadPracticeCases(st);
              }}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                examMode === "practice"
                  ? "bg-slate-900 text-white"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              Level Practice
            </button>
          </div>

          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5">
            {examMode === "five_case_session" && (
              <button
                type="button"
                onClick={() => {
                  setSelectedLevel("all");
                  startSession("all");
                }}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                  selectedLevel === "all"
                    ? "bg-cyan-800 text-white"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                All Grades
              </button>
            )}
            {TRAINING_STAGES.map((st) => {
              const unlocked = analytics ? analytics.stages[st.id].unlocked : st.id === 1;
              const active = selectedLevel === st.id;
              return (
                <button
                  key={st.id}
                  type="button"
                  disabled={!unlocked}
                  onClick={() => {
                    setSelectedLevel(st.id);
                    if (examMode === "five_case_session") startSession(st.id);
                    else loadPracticeCases(st.id);
                  }}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
                    active
                      ? "bg-cyan-800 text-white"
                      : "text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  {!unlocked && <Lock size={11} />}
                  <span>L{st.id}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* 5-Case Progress Indicator */}
      {examMode === "five_case_session" && sessionCases.length > 0 && (
        <div className="flex items-center gap-1.5">
          {sessionCases.map((c, idx) => {
            const isCurrent = idx === caseIndex;
            const isDone = idx < caseIndex || (isCurrent && submitted);
            return (
              <div
                key={c.id}
                className={`h-1.5 flex-1 rounded-full transition-colors ${
                  isCurrent
                    ? "bg-teal-700"
                    : isDone
                    ? "bg-emerald-500"
                    : "bg-slate-200"
                }`}
              />
            );
          })}
        </div>
      )}

      {/* Main Split Diagnostic Exam Workspace */}
      <div className="grid items-start gap-5 lg:grid-cols-[1fr_410px]">
        <RetinalViewer
          imagePath={activeCase.imagePath}
          caseCode={activeCase.caseCode}
          title={revealedCase ? revealedCase.title : `Blind Case ${activeCase.caseCode}`}
          eyeSide={activeCase.eyeSide}
          fieldOfView={activeCase.fieldOfView}
          resolutionLabel={activeCase.resolutionLabel}
          sourceCredit={
            revealedCase ? revealedCase.sourceCredit : "Concealed until submission"
          }
          license={revealedCase ? revealedCase.license : "Verified Archive"}
          toolMode="pan"
          clinicalAnnotations={revealedCase?.annotations ?? []}
          allowClinicalAnnotations={Boolean(
            revealedCase && revealedCase.annotations.length > 0
          )}
          showClinicalAnnotations={showClinicalAnnotations}
          onToggleClinicalAnnotations={setShowClinicalAnnotations}
          gradCam={aiResult?.gradCam ?? null}
          gradCamStatus={
            !submitted
              ? "idle"
              : aiStatus === "running"
              ? "running"
              : aiResult?.gradCamStatus ?? "unavailable"
          }
          gradCamMessage={aiResult?.gradCamMessage}
          allowGradCam={submitted}
          showGradCam={showGradCam}
          onToggleGradCam={setShowGradCam}
          onImageLoaded={handleImageLoaded}
        />

        {/* Right: Blind Grading Console & 3-Column Comparison */}
        <aside className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          {!submitted ? (
            <>
              <div className="flex items-start gap-2.5 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">
                <EyeOff size={15} className="mt-0.5 shrink-0 text-slate-500" />
                <div>
                  <p className="font-semibold text-slate-800">Independent Clinical Grading</p>
                  <p className="mt-0.5 leading-relaxed">{activeCase.vignette}</p>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Select ICDR Severity Grade
                  </h2>
                  <span className="font-mono text-[10px] text-slate-400">Keys 0–4</span>
                </div>

                <div className="mt-2.5 space-y-2" role="radiogroup" aria-label="ICDR DR Grade">
                  {ICDR_GRADE_CRITERIA.map((item) => {
                    const active = selectedGrade === item.grade;
                    const stageColor = DR_STAGES[item.grade].colorHex;
                    return (
                      <button
                        key={item.grade}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => setSelectedGrade(item.grade)}
                        className={`flex w-full items-start gap-3 rounded-lg border px-3.5 py-2.5 text-left transition-all ${
                          active
                            ? "border-slate-900 bg-slate-900 text-white shadow-xs"
                            : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"
                        }`}
                      >
                        <span
                          className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded font-mono text-xs font-semibold"
                          style={{
                            backgroundColor: active ? "#FFFFFF" : `${stageColor}1F`,
                            color: active ? "#0F172A" : stageColor,
                          }}
                        >
                          {item.grade}
                        </span>
                        <div>
                          <p
                            className={`text-xs font-semibold ${
                              active ? "text-white" : "text-slate-900"
                            }`}
                          >
                            {item.title}
                          </p>
                          <p
                            className={`mt-0.5 text-[11px] ${
                              active ? "text-slate-300" : "text-slate-500"
                            }`}
                          >
                            {item.cue}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Pre-Submission Ask Dr. Aria Hint */}
              <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-slate-800">
                    Dr. Aria · Pre-Grading Hint
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setHintIndex((prev) =>
                        Math.min(activeCase.preSubmissionHints.length - 1, prev + 1)
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-md border border-teal-200 bg-white px-2.5 py-1 text-[11px] font-medium text-teal-800 hover:bg-teal-50"
                  >
                    <HelpCircle size={12} />
                    <span>{hintIndex < 0 ? "Ask AI Mentor" : "Next Hint"}</span>
                  </button>
                </div>
                {hintIndex >= 0 && (
                  <p className="mt-2 text-xs leading-relaxed text-slate-700">
                    {activeCase.preSubmissionHints[hintIndex]}
                  </p>
                )}
              </div>

              {submitError && (
                <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800">
                  {submitError}
                </div>
              )}

              <button
                type="button"
                onClick={handleSubmitDiagnosis}
                disabled={selectedGrade === null || submitting}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-medium text-white shadow-xs transition-colors hover:bg-teal-800 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500"
              >
                <span>{submitting ? "Locking & Running AI…" : "Submit & Lock Diagnosis"}</span>
                <ArrowRight size={15} />
              </button>
            </>
          ) : (
            /* Post-Submission 3-Column Comparison Interface */
            <div className="space-y-4">
              {evaluation && revealedCase && (
                <>
                  <div
                    className={`rounded-lg border p-3.5 ${
                      evaluation.userCorrect
                        ? "border-emerald-200 bg-emerald-50/70"
                        : evaluation.referableMatch
                        ? "border-amber-200 bg-amber-50/70"
                        : "border-red-200 bg-red-50/70"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                        {evaluation.userCorrect ? (
                          <CheckCircle2 size={15} className="text-emerald-700" />
                        ) : (
                          <AlertCircle
                            size={15}
                            className={
                              evaluation.referableMatch ? "text-amber-700" : "text-red-700"
                            }
                          />
                        )}
                        {evaluation.userCorrect
                          ? "Correct Classification"
                          : `Grade Difference: Δ${evaluation.gradeDelta}`}
                      </span>
                      <span className="font-mono text-[10px] font-semibold text-slate-700">
                        {evaluation.referableMatch
                          ? "Referable Triage Match"
                          : "Referable Triage Mismatch"}
                      </span>
                    </div>
                  </div>

                  {/* Three Distinct Columns: YOUR DIAGNOSIS | AI PREDICTION | VERIFIED GROUND TRUTH */}
                  <div className="grid grid-cols-3 gap-2">
                    <div className="rounded-lg border border-slate-200 bg-white p-2.5">
                      <span className="block text-[9px] font-semibold uppercase tracking-wider text-slate-400">
                        YOUR DIAGNOSIS
                      </span>
                      <p className="mt-1 font-mono text-sm font-bold text-slate-900">
                        Grade {evaluation.userGrade}
                      </p>
                      <p className="mt-0.5 text-[11px] leading-tight text-slate-600">
                        {ICDR_GRADE_CRITERIA[evaluation.userGrade].title}
                      </p>
                      <span
                        className={`mt-1.5 inline-block text-[10px] font-semibold ${
                          evaluation.userCorrect ? "text-emerald-700" : "text-amber-700"
                        }`}
                      >
                        {evaluation.userCorrect ? "Correct" : "Incorrect"}
                      </span>
                    </div>

                    <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-2.5">
                      <span className="block text-[9px] font-semibold uppercase tracking-wider text-slate-400">
                        AI PREDICTION
                      </span>
                      {aiStatus === "running" ? (
                        <p className="mt-1 text-[11px] text-slate-500">Running…</p>
                      ) : aiStatus === "error" || !aiResult || aiResult.isMock ? (
                        <p className="mt-1 text-[11px] font-medium text-amber-800">
                          AI prediction unavailable
                        </p>
                      ) : (
                        <>
                          <p className="mt-1 font-mono text-sm font-bold text-slate-900">
                            Grade {aiResult.grade}
                          </p>
                          <p className="mt-0.5 text-[11px] leading-tight text-slate-600">
                            {Math.round(aiResult.confidence * 100)}% conf
                          </p>
                          <span
                            className={`mt-1.5 inline-block text-[10px] font-semibold ${
                              evaluation.aiCorrect ? "text-emerald-700" : "text-amber-700"
                            }`}
                          >
                            {evaluation.aiCorrect ? "Correct" : "Incorrect"}
                          </span>
                        </>
                      )}
                    </div>

                    <div className="rounded-lg border border-teal-200 bg-teal-50/50 p-2.5">
                      <span className="block text-[9px] font-semibold uppercase tracking-wider text-teal-800">
                        VERIFIED GROUND TRUTH
                      </span>
                      <p className="mt-1 font-mono text-sm font-bold text-slate-900">
                        Grade {evaluation.groundTruthGrade}
                      </p>
                      <p className="mt-0.5 text-[11px] leading-tight text-slate-700">
                        {evaluation.groundTruthLabel}
                      </p>
                      <span className="mt-1.5 inline-block text-[10px] font-medium text-teal-800">
                        Verified Label
                      </span>
                    </div>
                  </div>

                  {/* Real Softmax Probability Distribution */}
                  {aiResult && !aiResult.isMock && (
                    <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
                      <div className="mb-2 flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                        <span>AI Class Probabilities</span>
                        <span className="font-mono">{aiResult.inferenceMs}ms</span>
                      </div>
                      <div className="space-y-1">
                        {aiResult.probabilities.map((p) => (
                          <div key={p.grade} className="flex items-center gap-2 text-[10px]">
                            <span className="w-10 font-mono text-slate-500">Gr {p.grade}</span>
                            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-200">
                              <div
                                className="h-full rounded-full transition-all"
                                style={{
                                  width: `${Math.round(p.probability * 100)}%`,
                                  backgroundColor: DR_STAGES[p.grade].colorHex,
                                }}
                              />
                            </div>
                            <span className="w-8 text-right font-mono tabular-nums text-slate-700">
                              {Math.round(p.probability * 100)}%
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Clinical Abnormalities */}
                  <div className="rounded-lg border border-slate-200 bg-white p-3 text-xs">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                      Visible Retinal Abnormalities
                    </span>
                    {visibleLesionTypes.length > 0 ? (
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {visibleLesionTypes.map((name) => (
                          <span
                            key={name}
                            className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-800"
                          >
                            {name}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <p className="mt-1 text-slate-600">
                        Normal retinal landmarks with no diabetic lesions.
                      </p>
                    )}
                  </div>

                  {aiResult &&
                    !aiResult.isMock &&
                    aiResult.grade !== revealedCase.groundTruthGrade && (
                      <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50/70 p-2.5 text-[11px] text-amber-900">
                        <ShieldAlert size={14} className="mt-0.5 shrink-0 text-amber-700" />
                        <span>
                          AI prediction differs from verified ground truth—always anchor clinical training on verified labels.
                        </span>
                      </div>
                    )}

                  <button
                    type="button"
                    onClick={handleAdvance}
                    className="flex w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-slate-800"
                  >
                    {examMode === "five_case_session" &&
                    caseIndex + 1 >= sessionCases.length ? (
                      <>
                        <ClipboardCheck size={15} />
                        <span>Complete 5-Case Session &amp; View Summary</span>
                      </>
                    ) : (
                      <>
                        <span>Next Case</span>
                        <ArrowRight size={15} />
                      </>
                    )}
                  </button>
                </>
              )}
            </div>
          )}
        </aside>
      </div>

      {/* Dr. Aria Clinical AI Mentor Explanation Panel */}
      {submitted && revealedCase && (
        <AiExplanationPanel
          trainingCase={revealedCase}
          aiResult={aiResult}
          aiStatus={aiStatus}
          userGrade={selectedGrade}
        />
      )}
    </div>
  );
}
