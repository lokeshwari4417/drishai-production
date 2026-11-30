"use client";

import { useState } from "react";
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  MapPin,
  Eye,
  ArrowUpRight,
  Send,
  MessageSquare,
} from "lucide-react";
import type { DetailedInferenceResult } from "@/lib/ai-inference";
import type { TrainingCase } from "@/lib/training-cases";

interface AiExplanationPanelProps {
  trainingCase: TrainingCase;
  aiResult: DetailedInferenceResult | null;
  aiStatus: "idle" | "running" | "done" | "error";
  userGrade?: 0 | 1 | 2 | 3 | 4 | null;
}

function describeGradCamQuadrant(x: number, y: number): string {
  const vert = y < 0.38 ? "superior" : y > 0.62 ? "inferior" : "central";
  const horiz = x < 0.38 ? "nasal/left" : x > 0.62 ? "temporal/right" : "mid-macular";
  return `${vert} ${horiz} region (${Math.round(x * 100)}%, ${Math.round(y * 100)}%)`;
}

function buildWhyIncorrectNote(
  userGrade: number,
  truthGrade: number,
  trainingCase: TrainingCase
): string {
  if (userGrade < truthGrade) {
    if (truthGrade === 4) {
      return `You graded ${userGrade}, underestimating sight-threatening Proliferative DR (Grade 4). Look closely for fine neovascular fronds or panretinal laser scars, which always supersede NPDR staging.`;
    }
    if (truthGrade === 3) {
      return `You graded ${userGrade}, missing the severity of multi-quadrant hemorrhages and ischemic cotton wool spots that move this case into Severe NPDR (Grade 3).`;
    }
    if (truthGrade === 2) {
      return `You graded ${userGrade}, missing hard exudate deposits or blot hemorrhages that take this scan beyond Mild NPDR/No DR into Moderate NPDR (Grade 2).`;
    }
    return `You graded ${userGrade}, missing subtle isolated pinpoint microaneurysms visible at ≥2x zoom or under Red-Free filtering (Grade 1).`;
  }

  return `You graded ${userGrade}, over-staging this scan relative to verified Grade ${truthGrade} (${trainingCase.groundTruthLabel}). Re-check whether physiological disc crescents, exposure hue, or focal exudate rings lacked true 4-2-1 severe or neovascular criteria.`;
}

export default function AiExplanationPanel({
  trainingCase,
  aiResult,
  aiStatus,
  userGrade,
}: AiExplanationPanelProps) {
  const { clinicalExplanation, groundTruthGrade, groundTruthLabel } = trainingCase;
  const aiAgreedWithTruth = aiResult && !aiResult.isMock && aiResult.grade === groundTruthGrade;

  const [mentorOpen, setMentorOpen] = useState(false);
  const [question, setQuestion] = useState("");
  const [mentorReply, setMentorReply] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);

  const handleAskMentor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!question.trim() || asking) return;
    setAsking(true);
    try {
      const prompt = `Context: DrishAI clinical training case ${trainingCase.caseCode} (${trainingCase.title}), verified ground truth Grade ${groundTruthGrade} (${groundTruthLabel}). Findings: ${clinicalExplanation.visibleAbnormalities.join(" ")} Grading rationale: ${clinicalExplanation.gradingRationale}. Question from learner: ${question}`;
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: prompt, history: [] }),
      });
      const data = await res.json();
      setMentorReply(
        data.reply ||
          `${clinicalExplanation.gradingRationale} Focus next on: ${clinicalExplanation.nextTimeCue}`
      );
    } catch {
      setMentorReply(
        `${clinicalExplanation.gradingRationale} Focus next on: ${clinicalExplanation.nextTimeCue}`
      );
    } finally {
      setAsking(false);
    }
  };

  return (
    <section
      aria-label="Dr. Aria Clinical AI Mentor"
      className="rounded-xl border border-slate-200 bg-white shadow-xs"
    >
      {/* Minimalist Professional Header (Dr. Aria — no cartoon avatar) */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-3.5">
        <div className="flex items-center gap-2.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-teal-200 bg-teal-50 text-teal-700">
            <Activity size={14} strokeWidth={2.2} />
          </span>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-semibold tracking-tight text-slate-900">
                Dr. Aria · Clinical AI Mentor
              </h3>
              <span className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[10px] text-slate-600">
                Assistive Reasoning
              </span>
            </div>
            <p className="text-[11px] text-slate-500">
              Grounded in verified source pathology and live on-device EfficientNet inference
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setMentorOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50/70 px-2.5 py-1 text-xs font-medium text-teal-900 transition-colors hover:bg-teal-100/70"
          >
            <MessageSquare size={12.5} />
            <span>Ask AI Mentor</span>
          </button>

          {aiStatus === "running" && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-[11px] text-slate-600">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-teal-600" />
              Running TF.js…
            </span>
          )}
          {aiStatus === "done" && aiResult && !aiResult.isMock && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-200 bg-teal-50 px-2.5 py-1 font-mono text-[11px] font-medium text-teal-800">
              TF.js · {aiResult.inferenceMs}ms
            </span>
          )}
          {(aiStatus === "error" || aiResult?.isMock) && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 font-mono text-[11px] font-medium text-amber-800">
              AI prediction unavailable
            </span>
          )}
        </div>
      </div>

      {/* Optional Interactive Dr. Aria Follow-up Query */}
      {mentorOpen && (
        <div className="border-b border-slate-200 bg-slate-50/80 px-5 py-3.5">
          <form onSubmit={handleAskMentor} className="flex flex-col gap-2 sm:flex-row">
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ask Dr. Aria about lesion morphology, 4-2-1 criteria, or Grad-CAM focus…"
              className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-800 outline-none focus:border-teal-600"
            />
            <button
              type="submit"
              disabled={asking || !question.trim()}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50"
            >
              <Send size={12} />
              <span>{asking ? "Analyzing…" : "Ask Dr. Aria"}</span>
            </button>
          </form>
          {mentorReply && (
            <div className="mt-2.5 rounded-lg border border-teal-200 bg-white p-3 text-xs leading-relaxed text-slate-700">
              <strong className="text-teal-800">Dr. Aria:</strong> {mentorReply}
            </div>
          )}
        </div>
      )}

      <div className="grid gap-5 p-5 lg:grid-cols-2">
        {/* Column 1: Structured Clinical Findings */}
        <div className="space-y-4">
          <div>
            <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <Eye size={13} className="text-teal-700" />
              Visible Abnormalities
            </h4>
            <ul className="mt-2 space-y-1.5 text-sm leading-relaxed text-slate-700">
              {clinicalExplanation.visibleAbnormalities.map((item, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-teal-700" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <MapPin size={13} className="text-teal-700" />
              Retinal Regions Requiring Attention
            </h4>
            <ul className="mt-2 space-y-1.5 text-sm leading-relaxed text-slate-700">
              {clinicalExplanation.anatomicalLocations.map((loc, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-slate-400" />
                  <span>{loc}</span>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Features Supporting Severity Grade
            </h4>
            <ul className="mt-2 space-y-1.5 text-sm leading-relaxed text-slate-700">
              {clinicalExplanation.visualCharacteristics.map((cue, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-slate-400" />
                  <span>{cue}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Column 2: Rationale, Discrepancy Feedback, Grad-CAM Correlation & Next Focus */}
        <div className="space-y-4">
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Grade {groundTruthGrade} ({groundTruthLabel}) Rationale
            </h4>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-800">
              {clinicalExplanation.gradingRationale}
            </p>
          </div>

          {userGrade !== undefined && userGrade !== null && userGrade !== groundTruthGrade && (
            <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-4">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-amber-900">
                Why Your Selection Differed (Grade {userGrade} vs. Grade {groundTruthGrade})
              </h4>
              <p className="mt-1.5 text-xs leading-relaxed text-amber-950">
                {buildWhyIncorrectNote(userGrade, groundTruthGrade, trainingCase)}
              </p>
            </div>
          )}

          {/* Real AI & Grad-CAM Explainability Card */}
          <div className="rounded-lg border border-slate-200 bg-white p-4">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Explainable AI &amp; Grad-CAM Region
              </h4>
              {aiResult && !aiResult.isMock && (
                <span
                  className={`inline-flex items-center gap-1 text-xs font-medium ${
                    aiAgreedWithTruth ? "text-emerald-700" : "text-amber-700"
                  }`}
                >
                  {aiAgreedWithTruth ? (
                    <>
                      <CheckCircle2 size={13} /> Matches Ground Truth
                    </>
                  ) : (
                    <>
                      <AlertCircle size={13} /> Differs from Ground Truth
                    </>
                  )}
                </span>
              )}
            </div>

            {aiStatus === "error" || aiResult?.isMock ? (
              <p className="mt-2 text-xs text-amber-800">
                AI prediction and Grad-CAM unavailable — verify findings directly against clinical ground truth.
              </p>
            ) : aiResult ? (
              <div className="mt-2 space-y-2 text-xs leading-relaxed text-slate-600">
                <p>
                  EfficientNet TF.js predicted{" "}
                  <strong className="font-semibold text-slate-900">
                    Grade {aiResult.grade} (
                    {aiResult.probabilities.find((p) => p.grade === aiResult.grade)?.label})
                  </strong>{" "}
                  at{" "}
                  <span className="font-mono font-semibold text-slate-900">
                    {Math.round(aiResult.confidence * 100)}%
                  </span>{" "}
                  confidence
                  {aiResult.gradCam ? (
                    <>
                      . Grad-CAM (<code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[11px]">{aiResult.gradCam.layerName}</code>) concentrated in the{" "}
                      <strong className="font-medium text-slate-800">
                        {describeGradCamQuadrant(
                          aiResult.gradCam.peakInCrop.x,
                          aiResult.gradCam.peakInCrop.y
                        )}
                      </strong>
                      .
                    </>
                  ) : (
                    "."
                  )}
                </p>
                {!aiAgreedWithTruth && (
                  <p className="text-[11px] text-amber-900">
                    Model predictions are assistive signals only—never clinical ground truth.
                  </p>
                )}
              </div>
            ) : null}
          </div>

          <div className="rounded-lg border border-teal-200/80 bg-teal-50/60 p-4">
            <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-teal-900">
              <ArrowUpRight size={13} />
              Focus in Future Cases
            </h4>
            <p className="mt-1.5 text-sm leading-relaxed text-teal-950">
              {clinicalExplanation.nextTimeCue}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
