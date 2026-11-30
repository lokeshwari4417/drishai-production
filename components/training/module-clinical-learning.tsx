"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  BookOpen,
  ArrowRight,
  Stethoscope,
} from "lucide-react";
import RetinalViewer from "@/components/training/retinal-viewer";
import {
  LEARNING_TOPICS,
  TRAINING_CASES,
  EYE_ANATOMY_STRUCTURES,
  type EyeAnatomyStructure,
} from "@/lib/training-cases";
import {
  fetchTrainingProgress,
  updateTrainingProgressSettings,
} from "@/lib/training-api";

function InteractiveEyeCrossSection() {
  const [selectedId, setSelectedId] =
    useState<EyeAnatomyStructure["id"]>("retina");
  const selected =
    EYE_ANATOMY_STRUCTURES.find((s) => s.id === selectedId) ??
    EYE_ANATOMY_STRUCTURES[0];

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">
            Interactive Sagittal Cross-Section of the Human Eye
          </h3>
          <p className="text-xs text-slate-500">
            Select any anatomical structure to examine its physiological role and diabetic retinopathy implications
          </p>
        </div>
        <span className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
          Interactive Anatomy
        </span>
      </div>

      {/* Structure Selection Pills */}
      <div className="mt-4 flex flex-wrap gap-1.5" role="tablist" aria-label="Eye structures">
        {EYE_ANATOMY_STRUCTURES.map((st) => {
          const active = st.id === selectedId;
          return (
            <button
              key={st.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSelectedId(st.id)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                active
                  ? "border-teal-700 bg-teal-700 text-white"
                  : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
              }`}
            >
              {st.name}
            </button>
          );
        })}
      </div>

      <div className="mt-4 grid items-center gap-5 md:grid-cols-[1.15fr_1fr]">
        {/* Clean Scientific Medical Sagittal Eye Diagram */}
        <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4">
          <svg
            viewBox="0 0 420 260"
            className="mx-auto h-auto w-full max-w-[400px]"
            role="img"
            aria-label="Interactive sagittal cross-section of the human eye"
          >
            {/* Outer Sclera */}
            <path
              d="M 105 55 C 155 20, 295 25, 330 112 L 368 118 L 368 142 L 330 148 C 295 235, 155 240, 105 205 C 78 186, 56 160, 56 130 C 56 100, 78 74, 105 55 Z"
              fill="#FFFFFF"
              stroke="#64748B"
              strokeWidth="2.5"
            />
            {/* Cornea anterior bulge */}
            <path
              d="M 102 68 C 54 90, 54 170, 102 192"
              fill="#E0F2FE"
              fillOpacity="0.45"
              stroke="#0284C7"
              strokeWidth="2"
            />

            {/* Vitreous Chamber (clickable) */}
            <g
              onClick={() => setSelectedId("vitreous")}
              className="cursor-pointer"
            >
              <ellipse
                cx="228"
                cy="130"
                rx="105"
                ry="84"
                fill={selectedId === "vitreous" ? "#CCFBF1" : "#F1F5F9"}
                stroke={selectedId === "vitreous" ? "#0F766E" : "transparent"}
                strokeWidth="2"
              />
              <text
                x="218"
                y="133"
                textAnchor="middle"
                className="fill-slate-600 text-[11px] font-medium"
              >
                Vitreous Body
              </text>
            </g>

            {/* Retina lining inner posterior wall (clickable) */}
            <g
              onClick={() => setSelectedId("retina")}
              className="cursor-pointer"
            >
              <path
                d="M 155 44 C 245 24, 324 58, 332 114 M 332 146 C 324 202, 245 236, 155 216"
                fill="none"
                stroke={selectedId === "retina" ? "#0F766E" : "#E11D48"}
                strokeWidth={selectedId === "retina" ? "6" : "4"}
                strokeLinecap="round"
              />
              <text
                x="256"
                y="54"
                className="fill-slate-800 text-[11px] font-semibold"
              >
                Retina
              </text>
            </g>

            {/* Iris & Crystalline Lens (clickable) */}
            <line x1="108" y1="68" x2="108" y2="102" stroke="#334155" strokeWidth="4" strokeLinecap="round" />
            <line x1="108" y1="158" x2="108" y2="192" stroke="#334155" strokeWidth="4" strokeLinecap="round" />
            <g
              onClick={() => setSelectedId("lens")}
              className="cursor-pointer"
            >
              <ellipse
                cx="128"
                cy="130"
                rx="15"
                ry="34"
                fill={selectedId === "lens" ? "#BAE6FD" : "#E0F2FE"}
                stroke={selectedId === "lens" ? "#0369A1" : "#38BDF8"}
                strokeWidth={selectedId === "lens" ? "2.5" : "1.5"}
              />
              <text
                x="128"
                y="88"
                textAnchor="middle"
                className="fill-slate-700 text-[10px] font-semibold"
              >
                Lens
              </text>
            </g>

            {/* Optic Nerve (clickable) */}
            <g
              onClick={() => setSelectedId("optic_nerve")}
              className="cursor-pointer"
            >
              <rect
                x="325"
                y="115"
                width="54"
                height="28"
                rx="4"
                fill={selectedId === "optic_nerve" ? "#99F6E4" : "#FEF3C7"}
                stroke={selectedId === "optic_nerve" ? "#0F766E" : "#D97706"}
                strokeWidth="2"
              />
              <text
                x="354"
                y="162"
                textAnchor="middle"
                className="fill-slate-800 text-[10px] font-semibold"
              >
                Optic Nerve
              </text>
            </g>

            {/* Macula (clickable) */}
            <g
              onClick={() => setSelectedId("macula")}
              className="cursor-pointer"
            >
              <ellipse
                cx="326"
                cy="176"
                rx="8"
                ry="16"
                fill={selectedId === "macula" ? "#0F766E" : "#F59E0B"}
                fillOpacity="0.4"
                stroke={selectedId === "macula" ? "#0F766E" : "#D97706"}
                strokeWidth="1.5"
              />
              <text
                x="284"
                y="198"
                className="fill-slate-800 text-[10px] font-semibold"
              >
                Macula
              </text>
            </g>

            {/* Fovea (clickable) */}
            <g
              onClick={() => setSelectedId("fovea")}
              className="cursor-pointer"
            >
              <circle
                cx="326"
                cy="176"
                r="4.5"
                fill={selectedId === "fovea" ? "#0891B2" : "#BE123C"}
                stroke="#FFFFFF"
                strokeWidth="1.2"
              />
              <text
                x="348"
                y="186"
                className="fill-slate-800 text-[10px] font-semibold"
              >
                Fovea
              </text>
            </g>
          </svg>
        </div>

        {/* Selected Anatomical Details */}
        <div className="space-y-3">
          <div className="rounded-lg border border-teal-200 bg-teal-50/50 p-4">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-teal-800">
              Selected Structure
            </span>
            <h4 className="mt-1 text-base font-semibold text-slate-900">
              {selected.name}
            </h4>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-700">
              {selected.physiologicalRole}
            </p>
          </div>

          <div className="rounded-lg border border-slate-200 bg-white p-4">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              Diabetic Retinopathy Implications
            </span>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-700">
              {selected.drImplication}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

function RetinalDepthSchematic() {
  const layers = [
    {
      name: "Vitreous / Preretinal Interface",
      lesions: "Neovascularization (NVD / NVE), Preretinal Hemorrhage",
      fill: "#FFF1F2",
      stroke: "#FDA4AF",
      dot: "#BE123C",
    },
    {
      name: "Retinal Nerve Fiber Layer (RNFL)",
      lesions: "Cotton Wool Spots (microinfarcts), Flame-shaped Hemorrhages",
      fill: "#F5F3FF",
      stroke: "#DDD6FE",
      dot: "#7C3AED",
    },
    {
      name: "Inner Nuclear Layer",
      lesions: "Microaneurysms, Dot Intraretinal Hemorrhages",
      fill: "#ECFEFF",
      stroke: "#A5F3FC",
      dot: "#0891B2",
    },
    {
      name: "Outer Plexiform Layer",
      lesions: "Hard Exudates (lipid plaques), Blot Hemorrhages",
      fill: "#FFFBEB",
      stroke: "#FDE68A",
      dot: "#D97706",
    },
    {
      name: "Photoreceptors & RPE / Choroid",
      lesions: "Subretinal Laser Scars (PRP / Focal photocoagulation)",
      fill: "#F8FAFC",
      stroke: "#CBD5E1",
      dot: "#475569",
    },
  ];

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">
            Histologic Depth of Diabetic Retinopathy Lesions
          </h3>
          <p className="text-xs text-slate-500">
            Anatomical cross-section explaining why lesions differ in border sharpness and shape
          </p>
        </div>
        <span className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
          Retinal Layers
        </span>
      </div>

      <div className="mt-4 space-y-2">
        {layers.map((layer) => (
          <div
            key={layer.name}
            className="flex flex-col justify-between gap-1 rounded-lg border px-3.5 py-2.5 sm:flex-row sm:items-center"
            style={{ backgroundColor: layer.fill, borderColor: layer.stroke }}
          >
            <div className="flex items-center gap-2.5">
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: layer.dot }}
              />
              <span className="text-xs font-semibold text-slate-900">{layer.name}</span>
            </div>
            <span className="text-xs text-slate-700">{layer.lesions}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function ModuleClinicalLearning() {
  const [activeTopicId, setActiveTopicId] = useState<string>(LEARNING_TOPICS[0].id);
  const [activePinId, setActivePinId] = useState<string | null>(null);
  const [completedTopics, setCompletedTopics] = useState<string[]>([]);

  useEffect(() => {
    fetchTrainingProgress()
      .then((res) => setCompletedTopics(res.analytics.completedLearningTopics))
      .catch(() => {});
  }, []);

  const activeIdx = LEARNING_TOPICS.findIndex((t) => t.id === activeTopicId);
  const topic = LEARNING_TOPICS[activeIdx] ?? LEARNING_TOPICS[0];
  const isReviewed = completedTopics.includes(topic.id);

  useEffect(() => {
    setActivePinId(topic.interactivePins?.[0]?.id ?? null);
  }, [topic.id, topic.interactivePins]);

  const handleToggleReviewed = async () => {
    try {
      const res = await updateTrainingProgressSettings({
        toggleLearningTopicId: topic.id,
      });
      setCompletedTopics(res.analytics.completedLearningTopics);
    } catch {
      // ignore cleanly
    }
  };

  const activePin = topic.interactivePins?.find((p) => p.id === activePinId) ?? null;

  const gradeSpectrum = [0, 1, 2, 3, 4].map((grade) =>
    TRAINING_CASES.find((c) => c.groundTruthGrade === grade)
  );

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col justify-between gap-3 border-b border-slate-200 pb-4 md:flex-row md:items-end">
        <div>
          <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            MODULE 03 — CLINICAL LEARNING
          </span>
          <h1 className="mt-0.5 text-xl font-semibold tracking-tight text-slate-900">
            {topic.order}. {topic.title}
          </h1>
        </div>

        <div className="flex items-center gap-2">
          <span className="font-mono text-xs text-slate-500">
            {completedTopics.length}/{LEARNING_TOPICS.length} reviewed
          </span>
          <button
            type="button"
            onClick={handleToggleReviewed}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
              isReviewed
                ? "border-emerald-300 bg-emerald-50 text-emerald-900"
                : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            <CheckCircle2
              size={14}
              className={isReviewed ? "text-emerald-700" : "text-slate-400"}
            />
            <span>{isReviewed ? "Topic Reviewed" : "Mark as Reviewed"}</span>
          </button>
        </div>
      </div>

      {/* Main Layout */}
      <div className="grid items-start gap-6 lg:grid-cols-[280px_1fr]">
        {/* Left: Curriculum Sidebar (all 11 topics) */}
        <aside className="rounded-xl border border-slate-200 bg-white p-3 shadow-xs">
          <div className="mb-2 flex items-center gap-2 px-2 py-1 text-xs font-semibold uppercase tracking-wider text-slate-500">
            <BookOpen size={13} className="text-teal-700" />
            <span>Curriculum ({LEARNING_TOPICS.length})</span>
          </div>

          <nav aria-label="Clinical learning topics" className="space-y-1">
            {LEARNING_TOPICS.map((t) => {
              const active = t.id === topic.id;
              const done = completedTopics.includes(t.id);
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTopicId(t.id)}
                  className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition-colors ${
                    active
                      ? "bg-slate-900 font-medium text-white"
                      : "text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  <span className="truncate">
                    <span className="mr-1.5 font-mono text-[10px] text-slate-400">
                      {String(t.order).padStart(2, "0")}
                    </span>
                    {t.title}
                  </span>
                  {done && (
                    <CheckCircle2
                      size={13}
                      className={`shrink-0 ${active ? "text-teal-300" : "text-emerald-600"}`}
                    />
                  )}
                </button>
              );
            })}
          </nav>

          <div className="mt-4 border-t border-slate-100 pt-3">
            <Link
              href="/training/analysis"
              className="flex items-center justify-between rounded-lg border border-teal-200 bg-teal-50/70 px-3 py-2 text-xs font-semibold text-teal-900 transition-colors hover:bg-teal-100/70"
            >
              <span>Practice Spot the Lesion</span>
              <ArrowRight size={13} />
            </Link>
          </div>
        </aside>

        {/* Right: Lesson Content, Interactive Cross-Section & Real Fundus */}
        <div className="space-y-6">
          {/* Interactive Sagittal Cross-Sectional Eye Diagram for Anatomy of Human Eye */}
          {topic.showEyeDiagram && <InteractiveEyeCrossSection />}

          {/* Real Retinal Fundus Reference */}
          <RetinalViewer
            imagePath={topic.imagePath}
            caseCode={`ATLAS-${String(topic.order).padStart(2, "0")}`}
            title={topic.title}
            eyeSide={topic.category}
            fieldOfView="Clinical Reference"
            resolutionLabel="High-Res Archive"
            sourceCredit={topic.imageCredit}
            license="Verified Open Medical Reference"
            toolMode="pan"
            learningPins={topic.interactivePins}
            activeLearningPinId={activePinId}
            onSelectLearningPin={setActivePinId}
          />

          {/* Interactive Pin Detail Banner */}
          {topic.interactivePins && activePin && (
            <div className="rounded-xl border border-teal-200 bg-teal-50/50 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: activePin.colorHex }}
                  />
                  <h2 className="text-sm font-semibold text-slate-900">{activePin.label}</h2>
                </div>
                <div className="flex flex-wrap gap-1">
                  {topic.interactivePins.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setActivePinId(p.id)}
                      className={`rounded-md px-2 py-0.5 text-[11px] font-medium transition-colors ${
                        p.id === activePin.id
                          ? "bg-teal-800 text-white"
                          : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-700">{activePin.detail}</p>
            </div>
          )}

          {/* Clinical Concept Card */}
          <article className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] font-medium text-slate-700">
                {topic.category}
              </span>
              <span className="text-slate-400">·</span>
              <span className="text-slate-500">{topic.readTime} read</span>
              <span className="text-slate-400">·</span>
              <span className="text-slate-500">{topic.imageCaption}</span>
            </div>

            <p className="mt-4 text-sm leading-relaxed text-slate-800 sm:text-[15px]">
              {topic.summary}
            </p>

            <div className="mt-5 grid gap-4 md:grid-cols-2">
              <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Key Diagnostic Criteria
                </h3>
                <ul className="mt-2.5 space-y-2 text-sm leading-relaxed text-slate-700">
                  {topic.keyPoints.map((pt, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-teal-700" />
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="flex flex-col justify-between rounded-lg border border-teal-200/80 bg-teal-50/50 p-4">
                <div>
                  <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-teal-900">
                    <Stethoscope size={13.5} />
                    Clinical Pearl
                  </h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-teal-950">
                    {topic.clinicalPearl}
                  </p>
                </div>
                <p className="mt-4 border-t border-teal-200/60 pt-2.5 text-[11px] text-teal-900/80">
                  Tip: Toggle Red-Free in the viewer above to observe how hemoglobin lesions darken relative to lipid deposits.
                </p>
              </div>
            </div>
          </article>

          {topic.showRetinalDepthDiagram && <RetinalDepthSchematic />}

          {/* ICDR Table + Real Fundus Progression */}
          {topic.comparisonTable && (
            <div className="space-y-4">
              <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
                <div className="border-b border-slate-200 px-5 py-3.5">
                  <h3 className="text-sm font-semibold text-slate-900">
                    ICDR Diabetic Retinopathy Severity Reference
                  </h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500">
                      <tr>
                        <th className="px-4 py-2.5 font-medium">Grade</th>
                        <th className="px-4 py-2.5 font-medium">Diagnosis</th>
                        <th className="px-4 py-2.5 font-medium">Ophthalmic Findings</th>
                        <th className="px-4 py-2.5 font-medium">Clinical Referral Timeline</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {topic.comparisonTable.map((row) => (
                        <tr key={row.grade}>
                          <td className="px-4 py-3 font-mono font-semibold text-slate-900">
                            {row.grade}
                          </td>
                          <td className="px-4 py-3 font-semibold text-teal-900">
                            {row.diagnosis}
                          </td>
                          <td className="px-4 py-3 text-slate-700">{row.criteria}</td>
                          <td className="px-4 py-3 text-slate-600">{row.management}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Real Fundus Spectrum (Grades 0 → 4)
                </h3>
                <div className="mt-3 grid gap-3 sm:grid-cols-5">
                  {gradeSpectrum.map((c, idx) =>
                    c ? (
                      <div
                        key={c.id}
                        className="overflow-hidden rounded-lg border border-slate-200 bg-slate-50"
                      >
                        <div className="aspect-square bg-[#070B11]">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={c.imagePath}
                            alt={`Grade ${idx} ${c.groundTruthLabel}`}
                            className="h-full w-full object-cover"
                          />
                        </div>
                        <div className="p-2">
                          <p className="font-mono text-[10px] font-semibold text-slate-500">
                            Grade {idx}
                          </p>
                          <p className="text-xs font-semibold text-slate-900">
                            {c.groundTruthLabel}
                          </p>
                        </div>
                      </div>
                    ) : null
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Previous / Next Navigation */}
          <div className="flex items-center justify-between border-t border-slate-200 pt-4">
            <button
              type="button"
              disabled={activeIdx <= 0}
              onClick={() => setActiveTopicId(LEARNING_TOPICS[activeIdx - 1].id)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronLeft size={14} />
              <span>Previous Topic</span>
            </button>

            {activeIdx < LEARNING_TOPICS.length - 1 ? (
              <button
                type="button"
                onClick={() => setActiveTopicId(LEARNING_TOPICS[activeIdx + 1].id)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-slate-800"
              >
                <span>Next: {LEARNING_TOPICS[activeIdx + 1].title}</span>
                <ChevronRight size={14} />
              </button>
            ) : (
              <Link
                href="/training/challenge"
                className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-teal-800"
              >
                <span>Enter Human vs AI 5-Case Exam</span>
                <ArrowRight size={14} />
              </Link>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
