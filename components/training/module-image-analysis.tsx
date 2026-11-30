"use client";

import { useEffect, useMemo, useRef, useState, useCallback } from "react";
import { useSearchParams } from "next/navigation";
import {
  CheckCircle2,
  AlertTriangle,
  Lock,
  ArrowRight,
  Trash2,
  RotateCcw,
  Undo2,
  Redo2,
  Info,
  Crosshair,
  HelpCircle,
  RefreshCw,
} from "lucide-react";
import RetinalViewer, { type UserAnnotation } from "@/components/training/retinal-viewer";
import AiExplanationPanel from "@/components/training/ai-explanation-panel";
import { runDetailedInference, type DetailedInferenceResult } from "@/lib/ai-inference";
import {
  LESION_CATEGORIES,
  LESION_BY_ID,
  TRAINING_STAGES,
  type BlindTrainingCase,
  type LesionCategoryId,
  type TrainingCase,
  type TrainingStageId,
} from "@/lib/training-cases";
import {
  fetchTrainingCases,
  fetchTrainingProgress,
  submitLesionAnnotations,
} from "@/lib/training-api";
import type {
  LesionEvaluationResult,
  ServerProgressAnalytics,
} from "@/lib/training-server-store";

export default function ModuleImageAnalysis() {
  const searchParams = useSearchParams();
  const initialStageParam = Number(searchParams.get("stage"));

  const [analytics, setAnalytics] = useState<ServerProgressAnalytics | null>(null);
  const [selectedStage, setSelectedStage] = useState<TrainingStageId>(
    initialStageParam === 2 || initialStageParam === 3 ? initialStageParam : 1
  );
  const [casesList, setCasesList] = useState<BlindTrainingCase[]>([]);
  const [loadingCases, setLoadingCases] = useState(true);
  const [apiError, setApiError] = useState<string | null>(null);
  const [activeCaseId, setActiveCaseId] = useState<string>("");

  const [toolMode, setToolMode] = useState<"pan" | "mark">("mark");
  const [drawShape, setDrawShape] = useState<"circle" | "box">("circle");
  const [activeLesion, setActiveLesion] = useState<LesionCategoryId>("microaneurysm");
  const [markerRadius, setMarkerRadius] = useState<number>(0.055);

  // Undo / Redo annotation stacks
  const [userAnnotations, setUserAnnotations] = useState<UserAnnotation[]>([]);
  const [redoStack, setRedoStack] = useState<UserAnnotation[]>([]);
  const [declaredNormal, setDeclaredNormal] = useState(false);

  // Contextual Mentor Hint state (pre-submission)
  const [hintIndex, setHintIndex] = useState<number>(-1);

  // Submission & Reveal state
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [revealedCase, setRevealedCase] = useState<TrainingCase | null>(null);
  const [evaluation, setEvaluation] = useState<LesionEvaluationResult | null>(null);
  const [showClinicalAnnotations, setShowClinicalAnnotations] = useState(false);
  const [showGradCam, setShowGradCam] = useState(false);

  const loadedImgRef = useRef<HTMLImageElement | null>(null);
  const [aiResult, setAiResult] = useState<DetailedInferenceResult | null>(null);
  const [aiStatus, setAiStatus] = useState<"idle" | "running" | "done" | "error">("idle");

  const loadWorkspace = useCallback(async (stage: TrainingStageId) => {
    setLoadingCases(true);
    setApiError(null);
    try {
      const [progRes, casesRes] = await Promise.all([
        fetchTrainingProgress(),
        fetchTrainingCases({ module: "spot", stage, blind: true }),
      ]);
      setAnalytics(progRes.analytics);
      const list = casesRes.cases as BlindTrainingCase[];
      setCasesList(list);
      if (list.length > 0) {
        setActiveCaseId((prev) => (list.some((c) => c.id === prev) ? prev : list[0].id));
      }
    } catch (err: any) {
      setApiError(err.message || "Could not load Spot the Lesion cases from server.");
    } finally {
      setLoadingCases(false);
    }
  }, []);

  useEffect(() => {
    loadWorkspace(selectedStage);
  }, [selectedStage, loadWorkspace]);

  // Enforce level unlock guard when analytics arrive
  useEffect(() => {
    if (analytics && !analytics.stages[selectedStage].unlocked) {
      setSelectedStage(1);
    }
  }, [analytics, selectedStage]);

  const activeCase = useMemo(
    () => casesList.find((c) => c.id === activeCaseId) ?? casesList[0] ?? null,
    [casesList, activeCaseId]
  );

  const resetCaseWork = useCallback(() => {
    setUserAnnotations([]);
    setRedoStack([]);
    setDeclaredNormal(false);
    setHintIndex(-1);
    setSubmitting(false);
    setSubmitError(null);
    setRevealedCase(null);
    setEvaluation(null);
    setShowClinicalAnnotations(false);
    setShowGradCam(false);
    setAiResult(null);
    setAiStatus("idle");
    setToolMode("mark");
  }, []);

  useEffect(() => {
    resetCaseWork();
  }, [activeCase?.id, resetCaseWork]);

  const handleImageLoaded = useCallback((img: HTMLImageElement) => {
    loadedImgRef.current = img;
  }, []);

  const handleAddAnnotation = useCallback((ann: Omit<UserAnnotation, "id">) => {
    setDeclaredNormal(false);
    setRedoStack([]);
    setUserAnnotations((prev) => [
      ...prev,
      { ...ann, id: `u-${Date.now()}-${Math.random().toString(36).slice(2, 6)}` },
    ]);
  }, []);

  const handleRemoveAnnotation = useCallback((id: string) => {
    setUserAnnotations((prev) => {
      const target = prev.find((a) => a.id === id);
      if (target) setRedoStack((r) => [target, ...r]);
      return prev.filter((a) => a.id !== id);
    });
  }, []);

  const handleUndo = useCallback(() => {
    setUserAnnotations((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      setRedoStack((r) => [last, ...r]);
      return prev.slice(0, -1);
    });
  }, []);

  const handleRedo = useCallback(() => {
    setRedoStack((prev) => {
      if (prev.length === 0) return prev;
      const [first, ...rest] = prev;
      setUserAnnotations((u) => [...u, first]);
      return rest;
    });
  }, []);

  // Keyboard shortcuts Ctrl+Z / Ctrl+Y for Undo/Redo
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (revealedCase) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
      } else if (
        (e.ctrlKey || e.metaKey) &&
        (e.key.toLowerCase() === "y" || (e.shiftKey && e.key.toLowerCase() === "z"))
      ) {
        e.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [revealedCase, handleUndo, handleRedo]);

  const handleSubmitObservation = async () => {
    if (!activeCase || revealedCase || submitting) return;
    if (!declaredNormal && userAnnotations.length === 0) return;

    setSubmitting(true);
    setSubmitError(null);
    setToolMode("pan");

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
      const res = await submitLesionAnnotations({
        caseId: activeCase.id,
        annotations: userAnnotations.map((a) => ({
          id: a.id,
          category: a.category,
          shape: a.shape,
          x: a.x,
          y: a.y,
          r: a.r,
          w: a.w,
          h: a.h,
        })),
        declaredNormal,
        aiGrade: liveInference && !liveInference.isMock ? liveInference.grade : null,
        aiConfidence: liveInference && !liveInference.isMock ? liveInference.confidence : null,
        aiIsMock: liveInference?.isMock ?? false,
      });

      setEvaluation(res.evaluation);
      setRevealedCase(res.revealedCase);
      setAnalytics(res.analytics);
      setShowClinicalAnnotations(res.revealedCase.annotations.length > 0);
      setShowGradCam(Boolean(liveInference?.gradCam));
    } catch (err: any) {
      setSubmitError(err.message || "Failed to evaluate annotations against server.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleNextCase = () => {
    const idx = casesList.findIndex((c) => c.id === activeCase?.id);
    if (idx >= 0 && idx + 1 < casesList.length) {
      setActiveCaseId(casesList[idx + 1].id);
    } else if (
      selectedStage < 3 &&
      analytics?.stages[(selectedStage + 1) as TrainingStageId].unlocked
    ) {
      setSelectedStage((selectedStage + 1) as TrainingStageId);
    } else if (casesList.length > 0) {
      setActiveCaseId(casesList[0].id);
    }
  };

  if (loadingCases && !activeCase) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-12 text-center">
        <div className="mx-auto h-6 w-6 animate-spin rounded-full border-2 border-slate-200 border-t-teal-700" />
        <p className="mt-3 text-sm text-slate-600">Loading clinical retinal cases…</p>
      </div>
    );
  }

  if (apiError || !activeCase) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50/70 p-8 text-center">
        <p className="text-sm font-semibold text-red-900">
          {apiError || "No cases available for this level."}
        </p>
        <button
          type="button"
          onClick={() => loadWorkspace(selectedStage)}
          className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800"
        >
          <RefreshCw size={13} />
          Retry Loading Cases
        </button>
      </div>
    );
  }

  const submitted = Boolean(revealedCase && evaluation);

  return (
    <div className="space-y-5">
      {/* Header & Level Selector */}
      <div className="flex flex-col justify-between gap-3 border-b border-slate-200 pb-4 lg:flex-row lg:items-center">
        <div>
          <div className="flex items-center gap-2">
            <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-teal-700">
              MODULE 01 — SPOT THE LESION
            </span>
            <span className="text-slate-300">·</span>
            <span className="font-mono text-[11px] text-slate-500">
              Case {activeCase.caseCode}
            </span>
          </div>
          <h1 className="mt-0.5 text-xl font-semibold tracking-tight text-slate-900">
            {revealedCase ? revealedCase.title : `Retinal Lesion Analysis · ${activeCase.caseCode}`}
          </h1>
        </div>

        {/* Progressive Level Pills + Case Switcher */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5">
            {TRAINING_STAGES.map((st) => {
              const unlocked = analytics ? analytics.stages[st.id].unlocked : st.id === 1;
              const active = selectedStage === st.id;
              return (
                <button
                  key={st.id}
                  type="button"
                  disabled={!unlocked}
                  onClick={() => setSelectedStage(st.id)}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
                    active
                      ? "bg-slate-900 text-white"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  }`}
                  title={unlocked ? st.name : "Pass prior level to unlock"}
                >
                  {!unlocked && <Lock size={11} />}
                  <span>
                    L{st.id} · {st.title}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-0.5">
            {casesList.map((c) => {
              const active = c.id === activeCase.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setActiveCaseId(c.id)}
                  className={`rounded-md px-2.5 py-1 font-mono text-[11px] font-medium transition-colors ${
                    active
                      ? "bg-teal-700 text-white"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  }`}
                >
                  {c.caseCode}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Main Split Diagnostic Workstation */}
      <div className="grid items-start gap-5 lg:grid-cols-[1fr_390px]">
        <RetinalViewer
          imagePath={activeCase.imagePath}
          caseCode={activeCase.caseCode}
          title={revealedCase ? revealedCase.title : `Case ${activeCase.caseCode}`}
          eyeSide={activeCase.eyeSide}
          fieldOfView={activeCase.fieldOfView}
          resolutionLabel={activeCase.resolutionLabel}
          sourceCredit={revealedCase ? revealedCase.sourceCredit : "DrishAI Verified Case Bank"}
          license={revealedCase ? revealedCase.license : "Open Archive"}
          toolMode={submitted ? "pan" : toolMode}
          onToolModeChange={submitted ? undefined : setToolMode}
          drawShape={drawShape}
          onDrawShapeChange={submitted ? undefined : setDrawShape}
          activeLesionCategory={activeLesion}
          annotationRadius={markerRadius}
          userAnnotations={userAnnotations}
          onAddAnnotation={submitted ? undefined : handleAddAnnotation}
          onRemoveAnnotation={submitted ? undefined : handleRemoveAnnotation}
          clinicalAnnotations={revealedCase?.annotations ?? []}
          allowClinicalAnnotations={Boolean(revealedCase && revealedCase.annotations.length > 0)}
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

        {/* Right: Annotation Toolbar & Quantitative Evaluation */}
        <aside className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="border-b border-slate-100 pb-3.5">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Examination Brief
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-700">
              {activeCase.vignette}
            </p>
          </div>

          {!submitted ? (
            <>
              {/* Lesion Selector */}
              <div>
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    1. Select Lesion Type
                  </label>
                  <span className="font-mono text-[11px] text-teal-700">
                    {toolMode === "mark"
                      ? drawShape === "box"
                        ? "Drag to draw box"
                        : "Click to mark"
                      : "Pan active"}
                  </span>
                </div>

                <div className="mt-2.5 space-y-1.5">
                  {LESION_CATEGORIES.map((lesion) => {
                    const selected = activeLesion === lesion.id && !declaredNormal;
                    return (
                      <button
                        key={lesion.id}
                        type="button"
                        onClick={() => {
                          setActiveLesion(lesion.id);
                          setDeclaredNormal(false);
                          setToolMode("mark");
                        }}
                        className={`flex w-full items-start gap-2.5 rounded-lg border px-3 py-2 text-left transition-colors ${
                          selected
                            ? "border-teal-600 bg-teal-50/50"
                            : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"
                        }`}
                      >
                        <span
                          className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: lesion.colorHex }}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-slate-900">
                              {lesion.name}
                            </span>
                            <span className="font-mono text-[10px] text-slate-400">
                              {lesion.shortLabel}
                            </span>
                          </div>
                          <p className="mt-0.5 line-clamp-1 text-[11px] text-slate-500">
                            {lesion.clinicalDepth}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Annotation Undo / Redo / Radius Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={handleUndo}
                    disabled={userAnnotations.length === 0}
                    className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                    title="Undo last annotation (Ctrl+Z)"
                  >
                    <Undo2 size={12} /> Undo
                  </button>
                  <button
                    type="button"
                    onClick={handleRedo}
                    disabled={redoStack.length === 0}
                    className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                    title="Redo annotation (Ctrl+Y)"
                  >
                    <Redo2 size={12} /> Redo
                  </button>
                </div>

                {drawShape === "circle" && (
                  <div className="flex items-center gap-1">
                    {[
                      { label: "S", val: 0.035 },
                      { label: "M", val: 0.055 },
                      { label: "L", val: 0.085 },
                    ].map((sz) => (
                      <button
                        key={sz.label}
                        type="button"
                        onClick={() => setMarkerRadius(sz.val)}
                        className={`rounded px-2 py-0.5 font-mono text-[11px] font-semibold transition-colors ${
                          markerRadius === sz.val
                            ? "bg-slate-900 text-white"
                            : "bg-white text-slate-600 hover:bg-slate-100"
                        }`}
                      >
                        {sz.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Placed Markings List or Normal Declaration */}
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    2. User Annotations ({userAnnotations.length})
                  </span>
                  {userAnnotations.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setRedoStack([...userAnnotations]);
                        setUserAnnotations([]);
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-red-700"
                    >
                      <Trash2 size={11} /> Clear
                    </button>
                  )}
                </div>

                {userAnnotations.length > 0 ? (
                  <ul className="mt-2 max-h-32 space-y-1 overflow-y-auto pr-1">
                    {userAnnotations.map((ann, i) => {
                      const meta = LESION_BY_ID[ann.category];
                      return (
                        <li
                          key={ann.id}
                          className="flex items-center justify-between rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs"
                        >
                          <div className="flex items-center gap-2">
                            <span
                              className="h-2 w-2 rounded-full"
                              style={{ backgroundColor: meta.colorHex }}
                            />
                            <span className="font-medium text-slate-800">
                              #{i + 1} {meta.name}
                            </span>
                            <span className="font-mono text-[10px] uppercase text-slate-400">
                              {ann.shape}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleRemoveAnnotation(ann.id)}
                            className="text-slate-400 hover:text-red-700"
                            aria-label="Remove annotation"
                          >
                            ×
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <label className="mt-2 flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs text-slate-700 hover:bg-slate-100/70">
                    <input
                      type="checkbox"
                      checked={declaredNormal}
                      onChange={(e) => {
                        setDeclaredNormal(e.target.checked);
                        if (e.target.checked) setUserAnnotations([]);
                      }}
                      className="h-4 w-4 rounded border-slate-300 accent-teal-700"
                    />
                    <span>No diabetic lesions visible (Normal retina)</span>
                  </label>
                )}
              </div>

              {/* Pre-Submission Ask AI Mentor (Dr. Aria Contextual Hint) */}
              <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-slate-800">
                    Dr. Aria · Clinical Mentor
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
                onClick={handleSubmitObservation}
                disabled={submitting || (!declaredNormal && userAnnotations.length === 0)}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-medium text-white shadow-xs transition-colors hover:bg-teal-800 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500"
              >
                <Crosshair size={15} />
                <span>{submitting ? "Evaluating…" : "Submit Examination"}</span>
              </button>
            </>
          ) : (
            /* Post-Submission Quantitative Precision / Recall / IoU Comparison */
            <div className="space-y-4">
              {evaluation && revealedCase && (
                <>
                  <div
                    className={`rounded-lg border p-3.5 ${
                      evaluation.passed
                        ? "border-emerald-200 bg-emerald-50/70"
                        : "border-amber-200 bg-amber-50/70"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                        {evaluation.passed ? (
                          <CheckCircle2 size={15} className="text-emerald-700" />
                        ) : (
                          <AlertTriangle size={15} className="text-amber-700" />
                        )}
                        Lesion Accuracy: {evaluation.identificationAccuracyPct}%
                      </span>
                      <span className="font-mono text-xs font-semibold text-slate-700">
                        Grade {revealedCase.groundTruthGrade} · {revealedCase.groundTruthLabel}
                      </span>
                    </div>

                    {!evaluation.isHealthyCase && (
                      <div className="mt-3 grid grid-cols-3 gap-2 border-t border-slate-200/70 pt-2.5 text-center">
                        <div className="rounded bg-white/80 px-2 py-1.5">
                          <span className="block text-[10px] text-slate-500">Precision</span>
                          <span className="font-mono text-xs font-semibold text-slate-900">
                            {evaluation.precisionPct}%
                          </span>
                        </div>
                        <div className="rounded bg-white/80 px-2 py-1.5">
                          <span className="block text-[10px] text-slate-500">Recall</span>
                          <span className="font-mono text-xs font-semibold text-slate-900">
                            {evaluation.recallPct}%
                          </span>
                        </div>
                        <div className="rounded bg-white/80 px-2 py-1.5">
                          <span className="block text-[10px] text-slate-500">Mean IoU</span>
                          <span className="font-mono text-xs font-semibold text-slate-900">
                            {evaluation.meanIoU.toFixed(2)}
                          </span>
                        </div>
                      </div>
                    )}

                    <div className="mt-2.5 space-y-1 text-xs text-slate-700">
                      {!evaluation.isHealthyCase ? (
                        <>
                          <p>
                            <strong>Correctly identified:</strong>{" "}
                            <span className="font-mono">
                              {evaluation.correctlyIdentifiedCount}/{evaluation.totalClinicalCount}
                            </span>{" "}
                            · <strong>Missed:</strong>{" "}
                            <span className="font-mono">{evaluation.missedCount}</span> ·{" "}
                            <strong>Incorrect ROIs:</strong>{" "}
                            <span className="font-mono">{evaluation.falsePositiveCount}</span>
                          </p>
                          {evaluation.missedCategories.length > 0 && (
                            <p className="text-amber-900">
                              <strong>Missed categories:</strong>{" "}
                              {evaluation.missedCategories
                                .map((t) => LESION_BY_ID[t].name)
                                .join(", ")}
                            </p>
                          )}
                        </>
                      ) : (
                        <p>
                          {evaluation.passed
                            ? "Verified normal baseline with zero false-positive annotations."
                            : `Placed ${evaluation.falsePositiveCount} annotation(s) on a verified healthy retina.`}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Honest Annotation Provenance Disclosure */}
                  <div className="flex items-start gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-[11px] leading-relaxed text-slate-600">
                    <Info size={13} className="mt-0.5 shrink-0 text-teal-700" />
                    <span>{evaluation.annotationProvenanceNote}</span>
                  </div>

                  {/* Live AI Model Readout */}
                  <div className="rounded-lg border border-slate-200 bg-white p-3.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold uppercase tracking-wider text-slate-500">
                        On-Device AI Model Output
                      </span>
                      {aiResult && !aiResult.isMock && (
                        <span className="font-mono text-[11px] text-slate-500">
                          {aiResult.inferenceMs}ms
                        </span>
                      )}
                    </div>
                    {aiStatus === "running" && (
                      <p className="mt-2 text-slate-500">Running EfficientNet TF.js + Grad-CAM…</p>
                    )}
                    {aiStatus === "error" || aiResult?.isMock ? (
                      <p className="mt-2 text-amber-800">
                        AI prediction unavailable — review verified ground-truth annotations above.
                      </p>
                    ) : aiResult ? (
                      <div className="mt-2 space-y-1">
                        <p className="font-medium text-slate-900">
                          Predicted: Grade {aiResult.grade} (
                          {aiResult.probabilities.find((p) => p.grade === aiResult.grade)?.label}) ·{" "}
                          <span className="font-mono">
                            {Math.round(aiResult.confidence * 100)}%
                          </span>
                        </p>
                        <p className="text-[11px] text-slate-500">{aiResult.gradCamMessage}</p>
                      </div>
                    ) : null}
                  </div>
                </>
              )}

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={resetCaseWork}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <RotateCcw size={13} />
                  <span>Retry</span>
                </button>
                <button
                  type="button"
                  onClick={handleNextCase}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-medium text-white hover:bg-slate-800"
                >
                  <span>Next Case</span>
                  <ArrowRight size={13} />
                </button>
              </div>
            </div>
          )}
        </aside>
      </div>

      {/* Post-Submission Dr. Aria Explanation Engine */}
      {submitted && revealedCase && (
        <AiExplanationPanel
          trainingCase={revealedCase}
          aiResult={aiResult}
          aiStatus={aiStatus}
        />
      )}
    </div>
  );
}
