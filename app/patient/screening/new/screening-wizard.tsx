"use client";

import { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import { preprocessImage } from "@/lib/image-preprocess";
import {
  runDetailedInference,
  renderGradCamToCanvas,
  type DetailedInferenceResult,
} from "@/lib/ai-inference";
import { stageByGrade } from "@/lib/dr-stages";
import {
  saveLocalScreening,
  saveLocalDetailedReport,
} from "@/lib/local-screenings";
import { EyeMascot, AiRobotMascot } from "@/components/mascots/drishai-mascots";
import ScanRing from "@/components/scan-ring";
import { Sparkles } from "lucide-react";

interface WizardProps {
  patientId: string;
  patientName: string;
}

type EyeSelection = "LEFT" | "RIGHT" | "BOTH";

const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_FILE_BYTES = 10 * 1024 * 1024;

export default function ScreeningWizard({ patientId, patientName }: WizardProps) {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [eyeSelection, setEyeSelection] = useState<EyeSelection | null>(null);

  const [leftFile, setLeftFile] = useState<File | null>(null);
  const [leftPreview, setLeftPreview] = useState<string | null>(null);

  const [rightFile, setRightFile] = useState<File | null>(null);
  const [rightPreview, setRightPreview] = useState<string | null>(null);

  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState("Preparing retinal images...");

  const leftInputRef = useRef<HTMLInputElement>(null);
  const rightInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    return () => {
      if (leftPreview) URL.revokeObjectURL(leftPreview);
      if (rightPreview) URL.revokeObjectURL(rightPreview);
    };
  }, [leftPreview, rightPreview]);

  const handleEyeSelect = (selection: EyeSelection) => {
    setEyeSelection(selection);
    setStep(2);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>, side: "LEFT" | "RIGHT") => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      setError("Unsupported file format. Please choose a JPG, PNG, or WebP fundus image.");
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setError("Image file exceeds 10 MB size limit.");
      return;
    }

    if (side === "LEFT") {
      if (leftPreview) URL.revokeObjectURL(leftPreview);
      setLeftFile(file);
      setLeftPreview(URL.createObjectURL(file));
    } else {
      if (rightPreview) URL.revokeObjectURL(rightPreview);
      setRightFile(file);
      setRightPreview(URL.createObjectURL(file));
    }
    setError(null);
  };

  const handleLoadSample = async (side: "LEFT" | "RIGHT") => {
    try {
      setError(null);
      const res = await fetch("/sample_fundus.png");
      if (!res.ok) throw new Error("Could not load sample fundus image");
      const blob = await res.blob();
      const file = new File([blob], `sample_${side.toLowerCase()}_eye.png`, { type: "image/png" });

      if (side === "LEFT") {
        if (leftPreview) URL.revokeObjectURL(leftPreview);
        setLeftFile(file);
        setLeftPreview(URL.createObjectURL(file));
      } else {
        if (rightPreview) URL.revokeObjectURL(rightPreview);
        setRightFile(file);
        setRightPreview(URL.createObjectURL(file));
      }
    } catch (err: any) {
      setError(err.message || "Failed to load sample image");
    }
  };

  const handleSubmit = async () => {
    setError(null);

    if (eyeSelection === "LEFT" && !leftFile) {
      setError("Please upload a scan for your Left Eye.");
      return;
    }
    if (eyeSelection === "RIGHT" && !rightFile) {
      setError("Please upload a scan for your Right Eye.");
      return;
    }
    if (eyeSelection === "BOTH" && (!leftFile || !rightFile)) {
      setError("Please upload scans for both Left and Right Eyes.");
      return;
    }

    setStep(3);

    try {
      const processedEyes: Array<{
        eyeSide: "LEFT" | "RIGHT";
        previewDataUrl: string;
        inference: DetailedInferenceResult;
      }> = [];

      if (leftFile) {
        setStatusMessage("Preprocessing & screening Left Eye with EfficientNet...");
        const proc = await preprocessImage(leftFile);
        const inference = await runDetailedInference(proc.canvas, { computeGradCam: true });
        processedEyes.push({ eyeSide: "LEFT", previewDataUrl: proc.previewDataUrl, inference });
      }

      if (rightFile) {
        setStatusMessage("Preprocessing & screening Right Eye with EfficientNet...");
        const proc = await preprocessImage(rightFile);
        const inference = await runDetailedInference(proc.canvas, { computeGradCam: true });
        processedEyes.push({ eyeSide: "RIGHT", previewDataUrl: proc.previewDataUrl, inference });
      }

      if (processedEyes.length === 0) {
        throw new Error("No retinal scans available to analyze.");
      }

      // Select highest-risk eye clinically as primary overall grade
      const primary = [...processedEyes].sort((a, b) => {
        if (b.inference.grade !== a.inference.grade) return b.inference.grade - a.inference.grade;
        return b.inference.confidence - a.inference.confidence;
      })[0];

      const stageMeta = stageByGrade(primary.inference.grade);

      // Render genuine Grad-CAM map from top_activation layer to PNG data URL if available
      let heatmapDataUrl: string | undefined;
      if (primary.inference.gradCam) {
        const camCanvas = document.createElement("canvas");
        camCanvas.width = 224;
        camCanvas.height = 224;
        renderGradCamToCanvas(primary.inference.gradCam, camCanvas);
        heatmapDataUrl = camCanvas.toDataURL("image/png");
      }

      setStatusMessage("Saving structured screening report...");

      const formData = new FormData();
      formData.append("patientId", patientId);
      formData.append("drStage", stageMeta.key);
      formData.append("confidenceScore", String(primary.inference.confidence));
      formData.append("modelVersion", primary.inference.modelVersion);
      formData.append("recommendation", stageMeta.recommendation);
      if (heatmapDataUrl) formData.append("heatmapDataUrl", heatmapDataUrl);
      if (leftFile) formData.append("leftImage", leftFile);
      if (rightFile) formData.append("rightImage", rightFile);

      const res = await fetch("/api/screenings/new", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to save screening report");
      }

      if (data.persisted === false || String(data.screeningId).startsWith("local-")) {
        saveLocalScreening({
          id: data.screeningId,
          createdAt: new Date().toISOString(),
          eyeSide: primary.eyeSide,
          grade: primary.inference.grade,
          stageKey: stageMeta.key,
          confidence: primary.inference.confidence,
          recommendation: stageMeta.recommendation,
          imageDataUrl: primary.previewDataUrl,
          modelVersion: primary.inference.modelVersion,
        });

        saveLocalDetailedReport({
          id: data.screeningId,
          screeningDate: new Date().toISOString(),
          drStage: stageMeta.key,
          confidenceScore: primary.inference.confidence,
          recommendation: stageMeta.recommendation,
          patient: {
            name: patientName,
            age: 45,
            gender: "Unspecified",
            diabetesDuration: null,
            contactNumber: null,
          },
          images: processedEyes.map((e, idx) => ({
            id: `local-img-${idx}-${Date.now()}`,
            imagePath: e.previewDataUrl,
            eyeSide: e.eyeSide,
          })),
          analysis: {
            modelVersion: primary.inference.modelVersion,
            heatmapPath: heatmapDataUrl ?? null,
          },
        });
      }

      router.push(`/patient/screening/${data.screeningId}`);
    } catch (err: any) {
      setError(err.message || "An unexpected error occurred during AI screening.");
      setStep(2);
    }
  };

  if (step === 1) {
    return (
      <div className="mt-8 animate-fade-in">
        <div className="flex items-center gap-3">
          <EyeMascot size="sm" mood="curious" />
          <div>
            <h2 className="text-xl font-semibold text-slate-900">Step 1: Choose eyes to screen</h2>
            <p className="text-sm text-slate-500">Select single-eye or full bilateral screening.</p>
          </div>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          <button
            type="button"
            onClick={() => handleEyeSelect("LEFT")}
            className="card-interactive group flex flex-col items-center justify-center p-6 text-center cursor-pointer"
          >
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-brand-50 text-brand-600 group-hover:bg-brand-100 transition">
              <span className="font-mono text-sm font-bold">OS</span>
            </div>
            <h3 className="mt-4 font-semibold text-slate-900">Left Eye Only</h3>
            <p className="mt-1 text-xs text-slate-500">Single-eye fundus evaluation</p>
          </button>

          <button
            type="button"
            onClick={() => handleEyeSelect("RIGHT")}
            className="card-interactive group flex flex-col items-center justify-center p-6 text-center cursor-pointer"
          >
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-brand-50 text-brand-600 group-hover:bg-brand-100 transition">
              <span className="font-mono text-sm font-bold">OD</span>
            </div>
            <h3 className="mt-4 font-semibold text-slate-900">Right Eye Only</h3>
            <p className="mt-1 text-xs text-slate-500">Single-eye fundus evaluation</p>
          </button>

          <button
            type="button"
            onClick={() => handleEyeSelect("BOTH")}
            className="card-interactive group flex flex-col items-center justify-center p-6 bg-gradient-to-br from-brand-50/70 to-secondary-50/70 border-brand-200 text-center cursor-pointer"
          >
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-brand-600 text-white group-hover:scale-105 transition">
              <span className="font-mono text-sm font-bold">OU</span>
            </div>
            <h3 className="mt-4 font-semibold text-brand-700">Both Eyes</h3>
            <p className="mt-1 text-xs text-slate-600">Recommended full screening</p>
          </button>
        </div>
      </div>
    );
  }

  if (step === 2) {
    const showLeft = eyeSelection === "LEFT" || eyeSelection === "BOTH";
    const showRight = eyeSelection === "RIGHT" || eyeSelection === "BOTH";

    return (
      <div className="mt-8 animate-fade-in">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-semibold text-slate-900">Step 2: Upload scans for {patientName}</h2>
            <p className="text-sm text-slate-500 mt-1">JPG, PNG, or WebP fundus photos (max 10 MB each).</p>
          </div>
          <button
            type="button"
            onClick={() => setStep(1)}
            className="text-sm text-brand-600 hover:underline font-medium"
          >
            ← Change eye selection
          </button>
        </div>

        {error && (
          <div className="mt-4 p-4 bg-red-50 border border-red-200 text-red-700 rounded-xl text-sm">
            {error}
          </div>
        )}

        <div className="mt-6 grid gap-6 md:grid-cols-2">
          {showLeft && (
            <div className="card flex flex-col justify-between">
              <div>
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-brand-50 text-brand-700">
                  Left Eye Scan (OS)
                </span>

                {leftPreview ? (
                  <div className="mt-4 relative aspect-[4/3] rounded-xl overflow-hidden border border-slate-200 bg-slate-900">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={leftPreview} alt="Left Eye Retinal Preview" className="h-full w-full object-cover" />
                    <button
                      type="button"
                      onClick={() => {
                        setLeftFile(null);
                        setLeftPreview(null);
                      }}
                      className="absolute top-2 right-2 bg-red-600 hover:bg-red-700 text-white rounded-full p-1.5 shadow text-xs font-bold"
                      aria-label="Remove Left Eye image"
                    >
                      ✕
                    </button>
                  </div>
                ) : (
                  <div
                    onClick={() => leftInputRef.current?.click()}
                    className="mt-4 border-2 border-dashed border-brand-200 bg-[#F8FBFF] rounded-xl aspect-[4/3] flex flex-col items-center justify-center p-4 hover:border-brand-400 transition cursor-pointer text-center"
                  >
                    <EyeMascot size="sm" mood="curious" />
                    <p className="mt-2 text-sm font-medium text-slate-700">Click to upload Left Eye scan</p>
                    <p className="text-xs text-slate-400 mt-1">JPG, PNG, or WebP up to 10MB</p>
                  </div>
                )}
                <input
                  type="file"
                  ref={leftInputRef}
                  onChange={(e) => handleFileChange(e, "LEFT")}
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                />
              </div>

              {!leftPreview && (
                <button
                  type="button"
                  onClick={() => handleLoadSample("LEFT")}
                  className="mt-4 btn-secondary w-full text-xs"
                >
                  <Sparkles size={14} className="text-brand-600" />
                  Load Clinical Sample Fundus
                </button>
              )}
            </div>
          )}

          {showRight && (
            <div className="card flex flex-col justify-between">
              <div>
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-brand-50 text-brand-700">
                  Right Eye Scan (OD)
                </span>

                {rightPreview ? (
                  <div className="mt-4 relative aspect-[4/3] rounded-xl overflow-hidden border border-slate-200 bg-slate-900">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={rightPreview} alt="Right Eye Retinal Preview" className="h-full w-full object-cover" />
                    <button
                      type="button"
                      onClick={() => {
                        setRightFile(null);
                        setRightPreview(null);
                      }}
                      className="absolute top-2 right-2 bg-red-600 hover:bg-red-700 text-white rounded-full p-1.5 shadow text-xs font-bold"
                      aria-label="Remove Right Eye image"
                    >
                      ✕
                    </button>
                  </div>
                ) : (
                  <div
                    onClick={() => rightInputRef.current?.click()}
                    className="mt-4 border-2 border-dashed border-brand-200 bg-[#F8FBFF] rounded-xl aspect-[4/3] flex flex-col items-center justify-center p-4 hover:border-brand-400 transition cursor-pointer text-center"
                  >
                    <EyeMascot size="sm" mood="curious" />
                    <p className="mt-2 text-sm font-medium text-slate-700">Click to upload Right Eye scan</p>
                    <p className="text-xs text-slate-400 mt-1">JPG, PNG, or WebP up to 10MB</p>
                  </div>
                )}
                <input
                  type="file"
                  ref={rightInputRef}
                  onChange={(e) => handleFileChange(e, "RIGHT")}
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                />
              </div>

              {!rightPreview && (
                <button
                  type="button"
                  onClick={() => handleLoadSample("RIGHT")}
                  className="mt-4 btn-secondary w-full text-xs"
                >
                  <Sparkles size={14} className="text-brand-600" />
                  Load Clinical Sample Fundus
                </button>
              )}
            </div>
          )}
        </div>

        <div className="mt-8 flex justify-end">
          <button type="button" onClick={handleSubmit} className="btn-primary !px-6 !py-3">
            Run AI Diagnostic Scan →
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="card mt-8 flex flex-col items-center gap-5 border-brand-200/80 bg-gradient-to-b from-white via-[#EFF6FF]/60 to-white py-12 text-center">
      <div className="flex items-center gap-5">
        <AiRobotMascot size="lg" thinking={true} />
        <ScanRing mode="loading" color="#2563EB" size={92} />
      </div>

      <div className="space-y-1.5 max-w-md">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700">
          On-Device EfficientNet Inference
        </span>
        <h2 className="font-display text-2xl text-slate-900">
          {statusMessage}
        </h2>
        <p className="text-sm text-slate-500">
          Analyzing retinal fundus features and computing Grad-CAM spatial attention directly in your browser.
        </p>
      </div>

      <div className="mt-2 flex items-center gap-2 text-xs font-medium text-secondary-700">
        <EyeMascot size="xs" mood="scanning" />
        <span>Please wait a moment</span>
      </div>
    </div>
  );
}
