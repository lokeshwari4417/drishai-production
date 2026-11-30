"use client";

import { useState, useEffect, useRef } from "react";
import { runDetailedInference, renderGradCamToCanvas } from "@/lib/ai-inference";

interface ImageRecord {
  id: string;
  imagePath: string;
  eyeSide: string;
}

interface ScreeningWithRelations {
  id: string;
  screeningDate: Date;
  drStage: string | null;
  confidenceScore: number | null;
  recommendation: string | null;
  patient: {
    name: string;
    age: number;
    gender: string;
    diabetesDuration: number | null;
    contactNumber: string | null;
  };
  images: ImageRecord[];
  analysis: {
    modelVersion: string;
    heatmapPath: string | null;
  } | null;
}

interface ReportViewerProps {
  screening: ScreeningWithRelations;
}

const STAGE_INFO: Record<
  string,
  { label: string; bg: string; text: string; border: string; desc: string; severityLevel: string }
> = {
  NO_DR: {
    label: "No Diabetic Retinopathy",
    bg: "bg-emerald-50 bg-opacity-80 backdrop-blur",
    text: "text-emerald-700",
    border: "border-emerald-200",
    severityLevel: "Normal",
    desc: "The AI model did not detect indicators of diabetic retinopathy in the submitted retinal scan. Continue regular annual diabetic eye screening.",
  },
  MILD: {
    label: "Mild NPDR",
    bg: "bg-green-50 bg-opacity-80 backdrop-blur",
    text: "text-green-700",
    border: "border-green-200",
    severityLevel: "Stage 1 — Mild Non-Proliferative",
    desc: "Early microaneurysm indicators may be present in small retinal capillaries. Regular follow-up and glycemic monitoring are recommended.",
  },
  MODERATE: {
    label: "Moderate NPDR",
    bg: "bg-amber-50 bg-opacity-80 backdrop-blur",
    text: "text-amber-700",
    border: "border-amber-200",
    severityLevel: "Stage 2 — Moderate Non-Proliferative",
    desc: "Noticeable retinal vascular changes consistent with moderate non-proliferative retinopathy. Ophthalmologist follow-up within 3–6 months is advised.",
  },
  SEVERE: {
    label: "Severe NPDR",
    bg: "bg-orange-50 bg-opacity-80 backdrop-blur",
    text: "text-orange-700",
    border: "border-orange-200",
    severityLevel: "Stage 3 — Severe Non-Proliferative",
    desc: "Extensive retinal vascular changes suggesting significant ischemia risk. Prompt ophthalmologist evaluation within 2–4 weeks is strongly recommended.",
  },
  PROLIFERATIVE: {
    label: "Proliferative Diabetic Retinopathy (PDR)",
    bg: "bg-rose-50 bg-opacity-80 backdrop-blur",
    text: "text-rose-700",
    border: "border-rose-200",
    severityLevel: "Stage 4 — Advanced Proliferative",
    desc: "Advanced findings with potential abnormal neovascularization risk. Urgent specialist ophthalmologist evaluation is advised.",
  },
};

export default function ReportViewer({ screening }: ReportViewerProps) {
  const [activeEyeIndex, setActiveEyeIndex] = useState(0);
  const [showHeatmap, setShowHeatmap] = useState(true);
  const [heatmapOpacity, setHeatmapOpacity] = useState(70);
  const [liveGradCamStatus, setLiveGradCamStatus] = useState<"idle" | "computing" | "ready" | "unavailable">("idle");
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const { patient, drStage, confidenceScore, recommendation, images, analysis } = screening;
  const activeImage = images[activeEyeIndex] || null;

  // Use stored real Grad-CAM only when it differs from the raw image path (legacy mock copied raw image)
  const storedHeatmap =
    activeEyeIndex === 0 &&
    analysis?.heatmapPath &&
    activeImage &&
    analysis.heatmapPath !== activeImage.imagePath
      ? analysis.heatmapPath
      : null;

  const stageDetails = drStage
    ? STAGE_INFO[drStage]
    : {
        label: "Unknown Staging",
        bg: "bg-slate-50",
        text: "text-slate-700",
        border: "border-slate-200",
        severityLevel: "Unclassified",
        desc: "Screening data is incomplete or has not been classified.",
      };

  const confidencePercentage = confidenceScore ? Math.round(confidenceScore * 100) : 0;

  // Compute genuine TensorFlow.js EfficientNet Grad-CAM onto canvas when no stored static heatmap applies
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (!showHeatmap || !activeImage || storedHeatmap) {
      setLiveGradCamStatus(storedHeatmap ? "ready" : "idle");
      return;
    }

    let cancelled = false;
    setLiveGradCamStatus("computing");

    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = async () => {
      try {
        const res = await runDetailedInference(img, { computeGradCam: true });
        if (cancelled) return;
        if (res.gradCam && canvasRef.current) {
          renderGradCamToCanvas(res.gradCam, canvasRef.current);
          setLiveGradCamStatus("ready");
        } else {
          setLiveGradCamStatus("unavailable");
        }
      } catch {
        if (!cancelled) setLiveGradCamStatus("unavailable");
      }
    };
    img.onerror = () => {
      if (!cancelled) setLiveGradCamStatus("unavailable");
    };
    img.src = activeImage.imagePath;

    return () => {
      cancelled = true;
    };
  }, [activeImage, showHeatmap, storedHeatmap]);

  const dateStr = new Date(screening.screeningDate).toLocaleDateString("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  return (
    <div className="mt-6 grid gap-6 md:grid-cols-3">
      {/* Left Column: Diagnostics, Stage and Patient Bio */}
      <div className="md:col-span-1 space-y-6">
        <div className={`border rounded-2xl p-6 shadow-sm ${stageDetails.bg} ${stageDetails.border}`}>
          <span className={`text-xs font-semibold uppercase tracking-wider ${stageDetails.text}`}>
            {stageDetails.severityLevel}
          </span>
          <h2 className={`mt-1 text-2xl font-bold ${stageDetails.text}`}>
            {stageDetails.label}
          </h2>
          <p className="mt-3 text-sm text-slate-600 leading-relaxed">
            {stageDetails.desc}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm flex flex-col items-center text-center">
          <h3 className="text-sm font-semibold text-slate-500 uppercase tracking-wider">AI Model Confidence</h3>

          <div className="relative mt-6 flex items-center justify-center">
            <svg className="w-28 h-28 transform -rotate-90">
              <circle
                cx="56"
                cy="56"
                r="44"
                className="stroke-slate-100 fill-transparent"
                strokeWidth="10"
              />
              <circle
                cx="56"
                cy="56"
                r="44"
                className="stroke-brand-600 fill-transparent transition-all duration-500"
                strokeWidth="10"
                strokeDasharray={276}
                strokeDashoffset={276 - (276 * confidencePercentage) / 100}
                strokeLinecap="round"
              />
            </svg>
            <div className="absolute flex flex-col items-center">
              <span className="text-2xl font-black text-slate-800">{confidencePercentage}%</span>
              <span className="text-[10px] uppercase font-bold text-slate-400">Score</span>
            </div>
          </div>
          <p className="mt-4 text-xs text-slate-400 font-mono break-all">
            Model: {analysis?.modelVersion || "EfficientNet-DR (TF.js)"}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
          <h3 className="text-sm font-semibold text-slate-500 uppercase tracking-wider border-b border-slate-100 pb-2">
            Screening Context
          </h3>

          <div className="grid grid-cols-2 gap-y-3 gap-x-2 text-sm">
            <div>
              <span className="text-xs text-slate-400 block uppercase">Name</span>
              <span className="font-semibold text-slate-800">{patient.name}</span>
            </div>
            <div>
              <span className="text-xs text-slate-400 block uppercase">Age / Gender</span>
              <span className="font-semibold text-slate-800">{patient.age} yrs / {patient.gender}</span>
            </div>
            <div className="col-span-2">
              <span className="text-xs text-slate-400 block uppercase">Diabetes Duration</span>
              <span className="font-semibold text-slate-800">
                {patient.diabetesDuration ? `${patient.diabetesDuration} Years` : "Unspecified"}
              </span>
            </div>
            {patient.contactNumber && (
              <div className="col-span-2">
                <span className="text-xs text-slate-400 block uppercase">Contact Details</span>
                <span className="font-semibold text-slate-800">{patient.contactNumber}</span>
              </div>
            )}
            <div className="col-span-2">
              <span className="text-xs text-slate-400 block uppercase">Screening Date</span>
              <span className="font-semibold text-slate-800">{dateStr}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Right Column: Retinal Scans and Real Grad-CAM Explainability */}
      <div className="md:col-span-2 space-y-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-100 pb-4">
            <div className="flex bg-slate-100 rounded-lg p-1">
              {images.map((img, idx) => (
                <button
                  key={img.id}
                  type="button"
                  onClick={() => setActiveEyeIndex(idx)}
                  className={`px-4 py-2 text-xs font-semibold rounded-md transition duration-150 cursor-pointer ${
                    activeEyeIndex === idx
                      ? "bg-white text-slate-800 shadow"
                      : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  {img.eyeSide === "LEFT" ? "Left Eye Scan" : "Right Eye Scan"}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-4 text-sm font-medium text-slate-700">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showHeatmap}
                  onChange={(e) => setShowHeatmap(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                />
                <span>Show Grad-CAM Focus</span>
              </label>
            </div>
          </div>

          {activeImage ? (
            <div className="mt-6 flex flex-col items-center">
              <div className="relative max-w-full aspect-square w-[420px] rounded-2xl overflow-hidden bg-slate-950 shadow-inner border border-slate-200">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={activeImage.imagePath}
                  alt={`Retinal view of ${activeImage.eyeSide.toLowerCase()} eye`}
                  className="w-full h-full object-cover"
                />

                {showHeatmap && storedHeatmap && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={storedHeatmap}
                    alt="Grad-CAM spatial attention overlay"
                    style={{ opacity: heatmapOpacity / 100 }}
                    className="absolute inset-0 w-full h-full object-contain pointer-events-none mix-blend-screen transition-opacity duration-200"
                  />
                )}

                <canvas
                  ref={canvasRef}
                  width={224}
                  height={224}
                  style={{ opacity: showHeatmap && !storedHeatmap ? heatmapOpacity / 100 : 0 }}
                  className="absolute inset-0 w-full h-full object-contain pointer-events-none mix-blend-screen transition-opacity duration-200"
                />
              </div>

              {showHeatmap && (
                <div className="mt-4 w-full max-w-md space-y-2">
                  <div className="flex items-center gap-4 bg-slate-50 p-3 rounded-xl border border-slate-200/80">
                    <span className="text-xs font-medium text-slate-500 uppercase font-mono">Intensity</span>
                    <input
                      type="range"
                      min="10"
                      max="100"
                      value={heatmapOpacity}
                      onChange={(e) => setHeatmapOpacity(parseInt(e.target.value, 10))}
                      className="flex-1 h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer"
                    />
                    <span className="text-xs font-bold text-slate-700 w-9 text-right font-mono">{heatmapOpacity}%</span>
                  </div>
                  {liveGradCamStatus === "computing" && (
                    <p className="text-center text-xs text-brand-600">Computing live TensorFlow.js Grad-CAM...</p>
                  )}
                  {liveGradCamStatus === "unavailable" && (
                    <p className="text-center text-xs text-slate-500">
                      Grad-CAM map unavailable for this scan (ensure TF.js model weights are accessible).
                    </p>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="mt-6 py-20 text-center text-slate-400">
              No scan images are available for this record.
            </div>
          )}

          {showHeatmap && liveGradCamStatus === "ready" && (
            <div className="mt-6 bg-slate-50 rounded-xl p-4 border border-slate-200/80 grid sm:grid-cols-2 gap-4 text-xs text-slate-600">
              <div>
                <span className="font-semibold text-slate-800 block mb-1">Warm Crimson / Amber Peaks</span>
                Regions from <code className="text-[11px]">top_activation</code> contributing highest positive weight toward the predicted grade.
              </div>
              <div>
                <span className="font-semibold text-slate-800 block mb-1">Cool Cyan / Teal Regions</span>
                Lower-weight contextual retinal areas (model attention only — verify lesions clinically).
              </div>
            </div>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
          <h3 className="text-sm font-semibold text-slate-500 uppercase tracking-wider border-b border-slate-100 pb-2">
            Clinical Recommendation
          </h3>
          <div className="p-4 bg-brand-50/70 border border-brand-100 rounded-xl">
            <h4 className="text-sm font-bold text-brand-900">Suggested Follow-Up</h4>
            <p className="mt-2 text-sm text-brand-800 leading-relaxed font-medium">
              {recommendation || "Maintain regular glucose monitoring and schedule routine eye exams as advised by your doctor."}
            </p>
          </div>

          <div className="text-[11px] text-slate-400 leading-relaxed">
            <span className="font-semibold block uppercase text-[9px] tracking-wider text-rose-600 mb-1">Clinical Safety Disclaimer</span>
            This AI-assisted screening report is intended for supportive screening evaluation only and does not replace a dilated retinal examination by a qualified ophthalmologist.
          </div>
        </div>
      </div>
    </div>
  );
}
