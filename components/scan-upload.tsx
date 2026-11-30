"use client";

import { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import { UploadCloud, Eye, Sparkles, CheckCircle2, Layers } from "lucide-react";
import { preprocessImage, ProcessedImage } from "@/lib/image-preprocess";
import {
  runDetailedInference,
  renderGradCamToCanvas,
  type DetailedInferenceResult,
} from "@/lib/ai-inference";
import { stageByGrade } from "@/lib/dr-stages";
import { enqueueScreening, isNetworkError } from "@/lib/offline-queue";
import { saveLocalScreening } from "@/lib/local-screenings";
import SeverityBadge from "@/components/severity-badge";
import ScanRing from "@/components/scan-ring";
import { EyeMascot, AiRobotMascot } from "@/components/mascots/drishai-mascots";

type Stage = "idle" | "preprocessing" | "inferring" | "done" | "saving" | "error";

export default function ScanUpload({
  patientId,
  reportBasePath,
}: {
  patientId: string;
  /** e.g. "/patient/history" or "/report" — where "View full report" links after saving */
  reportBasePath: string;
}) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const gradCamCanvasRef = useRef<HTMLCanvasElement>(null);

  const [stage, setStage] = useState<Stage>("idle");
  const [eyeSide, setEyeSide] = useState<"LEFT" | "RIGHT">("LEFT");
  const [processed, setProcessed] = useState<ProcessedImage | null>(null);
  const [result, setResult] = useState<DetailedInferenceResult | null>(null);
  const [showGradCam, setShowGradCam] = useState(false);
  const [savedScreeningId, setSavedScreeningId] = useState<string | null>(null);
  const [savedLocallyOnly, setSavedLocallyOnly] = useState(false);
  const [queuedOffline, setQueuedOffline] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);

  useEffect(() => {
    if (!showGradCam || !result?.gradCam || !gradCamCanvasRef.current) return;
    renderGradCamToCanvas(result.gradCam, gradCamCanvasRef.current);
  }, [showGradCam, result]);

  async function handleFile(file: File) {
    setError(null);
    setResult(null);
    setShowGradCam(false);
    setSavedScreeningId(null);
    setSavedLocallyOnly(false);

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setError("Unsupported file format. Please upload a JPG, PNG, or WebP retinal fundus image.");
      setStage("error");
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setError("Image exceeds the 10 MB upload limit. Please use a smaller retinal image.");
      setStage("error");
      return;
    }

    try {
      setStage("preprocessing");
      const proc = await preprocessImage(file);
      setProcessed(proc);

      setStage("inferring");
      const inference = await runDetailedInference(proc.canvas, { computeGradCam: true });
      setResult(inference);
      setStage("done");
    } catch (err) {
      console.error(err);
      setError("Couldn't process that image. Please choose a valid JPG or PNG fundus photo.");
      setStage("error");
    }
  }

  async function handleSave() {
    if (!processed || !result) return;
    setStage("saving");
    setError(null);

    try {
      const res = await fetch("/api/screenings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          patientId,
          eyeSide,
          imageDataUrl: processed.previewDataUrl,
          grade: result.grade,
          confidence: result.confidence,
          modelVersion: result.modelVersion,
        }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? "Save failed");
      }

      const saved = await res.json();
      const info = stageByGrade(result.grade);

      if (saved.persisted === false) {
        saveLocalScreening({
          id: saved.id,
          createdAt: new Date().toISOString(),
          eyeSide,
          grade: result.grade,
          stageKey: info.key,
          confidence: result.confidence,
          recommendation: info.recommendation,
          imageDataUrl: processed.previewDataUrl,
          modelVersion: result.modelVersion,
        });
        setSavedLocallyOnly(true);
      }

      setSavedScreeningId(saved.id);
      setStage("done");
      router.refresh();
    } catch (err) {
      console.error(err);

      if (isNetworkError(err) && processed && result) {
        enqueueScreening({
          patientId,
          eyeSide,
          imageDataUrl: processed.previewDataUrl,
          grade: result.grade,
          confidence: result.confidence,
          modelVersion: result.modelVersion,
        });
        setQueuedOffline(true);
        setStage("done");
        return;
      }

      setError("Couldn't save this screening right now. Please try again.");
      setStage("error");
    }
  }

  function reset() {
    setStage("idle");
    setProcessed(null);
    setResult(null);
    setShowGradCam(false);
    setSavedScreeningId(null);
    setSavedLocallyOnly(false);
    setQueuedOffline(false);
    setError(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  const stageInfo = result ? stageByGrade(result.grade) : null;
  const busy = stage === "preprocessing" || stage === "inferring" || stage === "saving";
  const mascotMood =
    !result ? "curious" : result.grade >= 3 ? "alert" : result.grade === 0 ? "healthy" : "scanning";

  return (
    <div className="card space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
        <div>
          <h2 className="font-display text-xl text-slate-900 dark:text-white">
            Retinal Fundus Screening
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            JPG or PNG fundus image. Neural analysis runs locally in your browser via TensorFlow.js.
          </p>
        </div>

        <div className="flex items-center gap-2.5 self-start sm:self-center">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">Eye</span>
          <div className="flex overflow-hidden rounded-xl border border-slate-200 bg-slate-50 p-0.5 dark:border-slate-700 dark:bg-slate-800">
            {(["LEFT", "RIGHT"] as const).map((side) => (
              <button
                key={side}
                type="button"
                onClick={() => setEyeSide(side)}
                disabled={busy}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all ${
                  eyeSide === side
                    ? "bg-brand-600 text-white shadow-sm"
                    : "text-slate-600 hover:text-brand-700 dark:text-slate-300"
                }`}
              >
                {side === "LEFT" ? "Left (OS)" : "Right (OD)"}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Upload Dropzone */}
      {!processed && stage === "idle" && (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragActive(false);
            const file = e.dataTransfer.files?.[0];
            if (file) handleFile(file);
          }}
          onClick={() => fileInputRef.current?.click()}
          className={`flex cursor-pointer flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed px-6 py-10 text-center transition-all ${
            dragActive
              ? "border-brand-500 bg-brand-50/70 scale-[1.01]"
              : "border-brand-200/80 bg-[#F8FBFF] hover:border-brand-400 hover:bg-brand-50/40 dark:border-slate-700 dark:bg-slate-900/60"
          }`}
        >
          <EyeMascot size="md" mood="curious" />

          <div className="space-y-1">
            <p className="flex items-center justify-center gap-2 text-sm font-semibold text-slate-800 dark:text-slate-100">
              <UploadCloud size={17} className="text-brand-600" />
              {dragActive ? "Drop fundus image to analyze" : "Drag & drop a retinal image, or click to upload"}
            </p>
            <p className="text-xs text-slate-500">
              Best results with sharp focus on optic disc and macula (JPG or PNG)
            </p>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/png, image/jpeg"
            capture="environment"
            disabled={busy}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleFile(file);
            }}
            className="hidden"
          />
        </div>
      )}

      {/* Honest On-Device Processing State */}
      {(stage === "preprocessing" || stage === "inferring") && (
        <div className="flex flex-col items-center gap-4 rounded-2xl border border-brand-100 bg-gradient-to-b from-[#EFF6FF]/60 to-white py-10 px-6 text-center dark:border-slate-800 dark:from-slate-800/50 dark:to-slate-900">
          <div className="flex items-center gap-4">
            <AiRobotMascot size="md" thinking={true} />
            <ScanRing
              mode="loading"
              color={stage === "inferring" ? "#0D9488" : "#2563EB"}
              size={84}
            />
          </div>
          <div className="space-y-1">
            <p className="text-sm font-semibold text-slate-900 dark:text-white">
              {stage === "preprocessing"
                ? "Preparing your retinal image..."
                : "Analyzing retinal features on-device..."}
            </p>
            <p className="text-xs text-slate-500">
              Generating DR severity predictions &amp; visual attention map locally
            </p>
          </div>
        </div>
      )}

      {error && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <span>{error}</span>
          <button type="button" onClick={reset} className="font-semibold underline">
            Try again
          </button>
        </div>
      )}

      {/* Structured Clinical Results Card */}
      {processed && result && stageInfo && (
        <div className="animate-fade-up space-y-5">
          <div className="grid gap-6 md:grid-cols-[220px_1fr]">
            {/* Fundus Preview + Optional Real Grad-CAM Toggle */}
            <div className="space-y-2.5">
              <div className="relative aspect-square w-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-950 shadow-sm">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={processed.previewDataUrl}
                  alt="Preprocessed retinal fundus preview"
                  className="h-full w-full object-contain"
                />
                {showGradCam && result.gradCam && (
                  <canvas
                    ref={gradCamCanvasRef}
                    className="pointer-events-none absolute inset-0 h-full w-full object-contain mix-blend-screen opacity-80"
                  />
                )}
              </div>

              {result.gradCam && (
                <button
                  type="button"
                  onClick={() => setShowGradCam((v) => !v)}
                  className={`flex w-full items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                    showGradCam
                      ? "border-secondary-500 bg-secondary-50 text-secondary-700"
                      : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  }`}
                >
                  <Layers size={14} />
                  {showGradCam ? "Hide Attention Map" : "Show Grad-CAM Focus"}
                </button>
              )}
            </div>

            {/* Grading, Confidence & 5-Stage Distribution */}
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-100 bg-[#F8FBFF] p-4 dark:border-slate-800 dark:bg-slate-800/50">
                <div className="flex items-center gap-4">
                  <ScanRing
                    mode="result"
                    value={result.confidence}
                    color={stageInfo.colorHex}
                    size={76}
                    label="confidence"
                  />
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2">
                      <SeverityBadge stageKey={stageInfo.key} />
                      <span className="rounded-md bg-slate-200/70 px-2 py-0.5 font-mono text-[11px] font-medium text-slate-600 dark:bg-slate-700 dark:text-slate-300">
                        {eyeSide === "LEFT" ? "Left Eye" : "Right Eye"}
                      </span>
                    </div>
                    <p className="font-mono text-xs text-slate-500">
                      {result.modelVersion} &bull; {result.inferenceMs}ms inference
                    </p>
                  </div>
                </div>

                <EyeMascot size="sm" mood={mascotMood} />
              </div>

              <div className="rounded-2xl border border-slate-200/80 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Clinical Recommendation
                </p>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-700 dark:text-slate-200">
                  {stageInfo.recommendation}
                </p>
              </div>

              {/* Real Model Probabilities Across All 5 Classes */}
              <div className="space-y-2 rounded-2xl border border-slate-100 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                  <span className="flex items-center gap-1.5">
                    <Eye size={14} className="text-brand-600" />
                    AI Stage Probability Breakdown
                  </span>
                  <span className="font-mono">0–4 ICDR</span>
                </div>
                <div className="space-y-2 pt-1">
                  {result.probabilities.map((p) => {
                    const st = stageByGrade(p.grade);
                    const pct = Math.round(p.probability * 100);
                    return (
                      <div key={p.stageKey} className="space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className={p.grade === result.grade ? "font-bold text-slate-900 dark:text-white" : "text-slate-600 dark:text-slate-400"}>
                            {p.label}
                          </span>
                          <span className="font-mono text-slate-600 dark:text-slate-300">{pct}%</span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                          <div
                            className="h-full rounded-full transition-all duration-500"
                            style={{ width: `${pct}%`, backgroundColor: st.colorHex }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {result.isMock && (
                <p className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800">
                  Fallback preview mode: trained TF.js weights could not be loaded cleanly right now, so this result used fallback scoring.
                </p>
              )}

              {savedLocallyOnly && (
                <p className="flex items-center gap-2 rounded-xl border border-mint-200 bg-mint-50 px-3.5 py-2.5 text-xs font-medium text-mint-600">
                  <CheckCircle2 size={15} />
                  Saved on this device in Screening History (no database server required).
                </p>
              )}

              {queuedOffline && (
                <p className="rounded-xl bg-brand-50 px-3.5 py-2.5 text-xs text-brand-800">
                  Saved to offline browser queue and will sync automatically when connected.
                </p>
              )}

              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                {!savedScreeningId && !queuedOffline ? (
                  <button type="button" onClick={handleSave} disabled={busy} className="btn-primary">
                    {stage === "saving" ? "Saving..." : "Save Screening Result"}
                  </button>
                ) : savedScreeningId && !savedLocallyOnly ? (
                  <a href={`${reportBasePath}/${savedScreeningId}`} className="btn-primary animate-pop-in">
                    View Full Report
                  </a>
                ) : savedLocallyOnly ? (
                  <a href="/patient/history" className="btn-primary animate-pop-in">
                    Open Screening History
                  </a>
                ) : null}

                <button type="button" onClick={reset} disabled={busy} className="btn-secondary">
                  {savedScreeningId || queuedOffline ? "Screen Another Eye" : "Reset"}
                </button>

                <button
                  type="button"
                  onClick={() => window.dispatchEvent(new CustomEvent("drishai:open-chatbot"))}
                  className="btn-secondary text-xs text-brand-700"
                >
                  <Sparkles size={14} />
                  Ask Dr. AI About Result
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
