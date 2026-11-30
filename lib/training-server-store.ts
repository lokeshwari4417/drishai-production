import fs from "fs/promises";
import path from "path";
import type { DrStageKey } from "@/lib/dr-stages";
import {
  TRAINING_CASES,
  TRAINING_STAGES,
  type LesionCategoryId,
  type TrainingCase,
  type TrainingStageId,
  type ClinicalAnnotation,
} from "@/lib/training-cases";

export interface SubmittedUserAnnotation {
  id?: string;
  category: LesionCategoryId;
  shape: "circle" | "box";
  x: number; // center x [0..1]
  y: number; // center y [0..1]
  r?: number; // normalized radius if circle
  w?: number; // normalized width if box
  h?: number; // normalized height if box
}

export interface LesionEvaluationResult {
  isHealthyCase: boolean;
  correctlyIdentifiedCount: number;
  missedCount: number;
  falsePositiveCount: number;
  totalClinicalCount: number;
  precisionPct: number;
  recallPct: number;
  meanIoU: number;
  identificationAccuracyPct: number;
  passed: boolean;
  matchedCategories: LesionCategoryId[];
  missedCategories: LesionCategoryId[];
  extraCategories: LesionCategoryId[];
  perUserAnnotation: {
    index: number;
    category: LesionCategoryId;
    matched: boolean;
    bestIoU: number;
  }[];
  annotationProvenanceNote: string;
}

export interface PersistedAttempt {
  id: string;
  timestamp: string;
  module: "spot_the_lesion" | "human_vs_ai";
  sessionId?: string;
  caseId: string;
  caseCode: string;
  caseTitle: string;
  stage: TrainingStageId;
  groundTruthGrade: 0 | 1 | 2 | 3 | 4;
  userGrade?: 0 | 1 | 2 | 3 | 4;
  aiGrade?: 0 | 1 | 2 | 3 | 4 | null;
  aiConfidence?: number | null;
  aiIsMock?: boolean;
  isCorrect: boolean;
  referableMatch: boolean;
  gradeDelta?: number;
  lesionMetrics?: LesionEvaluationResult;
}

export interface DiagnosticSessionCaseOutcome {
  caseId: string;
  caseCode: string;
  caseTitle: string;
  imagePath: string;
  userGrade: 0 | 1 | 2 | 3 | 4;
  aiGrade: 0 | 1 | 2 | 3 | 4 | null;
  aiConfidence: number | null;
  aiIsMock: boolean;
  groundTruthGrade: 0 | 1 | 2 | 3 | 4;
  userCorrect: boolean;
  aiCorrect: boolean | null;
  gradeDelta: number;
  submittedAt: string;
}

export interface DiagnosticSessionSummary {
  totalCases: number;
  totalCorrect: number;
  userAccuracyPct: number;
  aiEvaluatedCount: number;
  aiCorrectCount: number;
  aiAccuracyPct: number | null;
  /** 5x5 matrix: matrix[truthGrade][userGrade] */
  confusionMatrix: number[][];
  gradeWisePerformance: {
    grade: 0 | 1 | 2 | 3 | 4;
    label: string;
    total: number;
    correct: number;
    accuracyPct: number | null;
  }[];
  casesNeedingImprovement: DiagnosticSessionCaseOutcome[];
}

export interface DiagnosticSessionRecord {
  id: string;
  level: TrainingStageId | "all";
  caseIds: string[];
  status: "in_progress" | "completed";
  createdAt: string;
  completedAt?: string;
  answers: DiagnosticSessionCaseOutcome[];
  summary?: DiagnosticSessionSummary;
}

export interface PersistedTrainingStore {
  attempts: PersistedAttempt[];
  sessions: DiagnosticSessionRecord[];
  passingThreshold: number;
  minCasesPerStage: number;
  instructorUnlockAll: boolean;
  completedLearningTopics: string[];
}

const DEFAULT_STORE: PersistedTrainingStore = {
  attempts: [],
  sessions: [],
  passingThreshold: 75,
  minCasesPerStage: 2,
  instructorUnlockAll: false,
  completedLearningTopics: [],
};

const DATA_DIR = path.join(process.cwd(), ".data");
const DATA_FILE = path.join(DATA_DIR, "training-store.json");

// Fallback in-memory copy in case filesystem is restricted
let memoryStore: PersistedTrainingStore | null = null;
let storageBackend: "local-json-file" | "memory-fallback" = "local-json-file";

export async function readTrainingStore(): Promise<{
  store: PersistedTrainingStore;
  storageBackend: string;
}> {
  try {
    const raw = await fs.readFile(DATA_FILE, "utf8");
    const parsed = JSON.parse(raw);
    const store: PersistedTrainingStore = {
      ...DEFAULT_STORE,
      ...parsed,
      attempts: Array.isArray(parsed.attempts) ? parsed.attempts : [],
      sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
      completedLearningTopics: Array.isArray(parsed.completedLearningTopics)
        ? parsed.completedLearningTopics
        : [],
    };
    memoryStore = store;
    storageBackend = "local-json-file";
    return { store, storageBackend };
  } catch (err: any) {
    if (err?.code === "ENOENT") {
      if (!memoryStore) memoryStore = structuredClone(DEFAULT_STORE);
      return { store: memoryStore, storageBackend };
    }
    if (!memoryStore) memoryStore = structuredClone(DEFAULT_STORE);
    storageBackend = "memory-fallback";
    return { store: memoryStore, storageBackend };
  }
}

export async function writeTrainingStore(
  store: PersistedTrainingStore
): Promise<{ storageBackend: string }> {
  memoryStore = store;
  try {
    await fs.mkdir(DATA_DIR, { recursive: true });
    await fs.writeFile(DATA_FILE, JSON.stringify(store, null, 2), "utf8");
    storageBackend = "local-json-file";
  } catch {
    storageBackend = "memory-fallback";
  }
  return { storageBackend };
}

function toBoundingBox(item: {
  shape?: "circle" | "box";
  x: number;
  y: number;
  r?: number;
  w?: number;
  h?: number;
}): { x1: number; y1: number; x2: number; y2: number } {
  if (item.shape === "box" && item.w !== undefined && item.h !== undefined) {
    const halfW = Math.max(0.01, item.w / 2);
    const halfH = Math.max(0.01, item.h / 2);
    return {
      x1: item.x - halfW,
      y1: item.y - halfH,
      x2: item.x + halfW,
      y2: item.y + halfH,
    };
  }
  const rad = Math.max(0.015, item.r ?? 0.055);
  return {
    x1: item.x - rad,
    y1: item.y - rad,
    x2: item.x + rad,
    y2: item.y + rad,
  };
}

function computeBoxIoU(
  a: { x1: number; y1: number; x2: number; y2: number },
  b: { x1: number; y1: number; x2: number; y2: number }
): number {
  const ix1 = Math.max(a.x1, b.x1);
  const iy1 = Math.max(a.y1, b.y1);
  const ix2 = Math.min(a.x2, b.x2);
  const iy2 = Math.min(a.y2, b.y2);
  const inter = Math.max(0, ix2 - ix1) * Math.max(0, iy2 - iy1);
  if (inter <= 0) return 0;
  const areaA = (a.x2 - a.x1) * (a.y2 - a.y1);
  const areaB = (b.x2 - b.x1) * (b.y2 - b.y1);
  const union = areaA + areaB - inter;
  return union > 0 ? inter / union : 0;
}

export function evaluateLesionAnnotations(
  trainingCase: TrainingCase,
  userAnnotations: SubmittedUserAnnotation[],
  declaredNormal: boolean
): LesionEvaluationResult {
  const clinical: ClinicalAnnotation[] = trainingCase.annotations;
  const expectedCategories = Array.from(new Set(clinical.map((a) => a.category)));
  const userCategories = Array.from(new Set(userAnnotations.map((a) => a.category)));

  if (trainingCase.isHealthyBaseline) {
    const passed = declaredNormal && userAnnotations.length === 0;
    return {
      isHealthyCase: true,
      correctlyIdentifiedCount: passed ? 1 : 0,
      missedCount: 0,
      falsePositiveCount: userAnnotations.length,
      totalClinicalCount: 0,
      precisionPct: userAnnotations.length === 0 ? 100 : 0,
      recallPct: passed ? 100 : 0,
      meanIoU: passed ? 1 : 0,
      identificationAccuracyPct: passed ? 100 : Math.max(0, 100 - userAnnotations.length * 30),
      passed,
      matchedCategories: [],
      missedCategories: [],
      extraCategories: userCategories,
      perUserAnnotation: userAnnotations.map((u, idx) => ({
        index: idx,
        category: u.category,
        matched: false,
        bestIoU: 0,
      })),
      annotationProvenanceNote:
        "Verified healthy baseline case with zero diabetic lesions.",
    };
  }

  const matchedClinicalIds = new Set<string>();
  const iouList: number[] = [];

  const perUserAnnotation = userAnnotations.map((u, idx) => {
    const uBox = toBoundingBox(u);
    let bestIoU = 0;
    let bestClinical: ClinicalAnnotation | null = null;

    for (const c of clinical) {
      const cBox = toBoundingBox({ shape: "circle", x: c.x, y: c.y, r: c.r });
      const iou = computeBoxIoU(uBox, cBox);
      const centerDist = Math.hypot(u.x - c.x, u.y - c.y);
      const withinTolerance = centerDist <= c.r + (u.r ?? Math.max(u.w ?? 0.05, u.h ?? 0.05) / 2) + 0.04;

      // Require same lesion category and spatial overlap/proximity
      if (u.category === c.category && (iou > 0.05 || withinTolerance)) {
        const effectiveScore = Math.max(iou, withinTolerance ? 0.25 : 0);
        if (effectiveScore > bestIoU) {
          bestIoU = iou;
          bestClinical = c;
        }
      }
    }

    if (bestClinical) {
      matchedClinicalIds.add(bestClinical.id);
      iouList.push(bestIoU);
      return { index: idx, category: u.category, matched: true, bestIoU: Number(bestIoU.toFixed(3)) };
    }
    return { index: idx, category: u.category, matched: false, bestIoU: 0 };
  });

  const tp = matchedClinicalIds.size;
  const fn = Math.max(0, clinical.length - tp);
  const fp = perUserAnnotation.filter((p) => !p.matched).length;

  const precisionPct =
    userAnnotations.length > 0
      ? Math.round((perUserAnnotation.filter((p) => p.matched).length / userAnnotations.length) * 100)
      : 0;
  const recallPct = clinical.length > 0 ? Math.round((tp / clinical.length) * 100) : 100;
  const meanIoU =
    iouList.length > 0
      ? Number((iouList.reduce((s, v) => s + v, 0) / iouList.length).toFixed(3))
      : 0;

  const matchedCategories = expectedCategories.filter((cat) => userCategories.includes(cat));
  const missedCategories = expectedCategories.filter((cat) => !userCategories.includes(cat));
  const extraCategories = userCategories.filter((cat) => !expectedCategories.includes(cat));

  const identificationAccuracyPct = Math.round(precisionPct * 0.4 + recallPct * 0.6);

  return {
    isHealthyCase: false,
    correctlyIdentifiedCount: tp,
    missedCount: fn,
    falsePositiveCount: fp,
    totalClinicalCount: clinical.length,
    precisionPct,
    recallPct,
    meanIoU,
    identificationAccuracyPct,
    passed: tp > 0 && recallPct >= 50,
    matchedCategories,
    missedCategories,
    extraCategories,
    perUserAnnotation,
    annotationProvenanceNote:
      "Quantitative IoU, precision, and recall are computed against educational visual callouts mapped from verified source descriptions (not pixel-level IDRiD masks).",
  };
}

const GRADE_NAMES = [
  "No DR",
  "Mild NPDR",
  "Moderate NPDR",
  "Severe NPDR",
  "Proliferative DR",
];

export function buildSessionSummary(answers: DiagnosticSessionCaseOutcome[]): DiagnosticSessionSummary {
  const totalCases = answers.length;
  const totalCorrect = answers.filter((a) => a.userCorrect).length;
  const userAccuracyPct = totalCases > 0 ? Math.round((totalCorrect / totalCases) * 100) : 0;

  const aiEvaluated = answers.filter((a) => a.aiGrade !== null && !a.aiIsMock);
  const aiCorrectCount = aiEvaluated.filter((a) => a.aiCorrect === true).length;
  const aiAccuracyPct =
    aiEvaluated.length > 0 ? Math.round((aiCorrectCount / aiEvaluated.length) * 100) : null;

  const confusionMatrix = Array.from({ length: 5 }, () => [0, 0, 0, 0, 0]);
  for (const ans of answers) {
    confusionMatrix[ans.groundTruthGrade][ans.userGrade] += 1;
  }

  const gradeWisePerformance = ([0, 1, 2, 3, 4] as const).map((grade) => {
    const items = answers.filter((a) => a.groundTruthGrade === grade);
    const correct = items.filter((a) => a.userCorrect).length;
    return {
      grade,
      label: GRADE_NAMES[grade],
      total: items.length,
      correct,
      accuracyPct: items.length > 0 ? Math.round((correct / items.length) * 100) : null,
    };
  });

  const casesNeedingImprovement = answers.filter((a) => !a.userCorrect);

  return {
    totalCases,
    totalCorrect,
    userAccuracyPct,
    aiEvaluatedCount: aiEvaluated.length,
    aiCorrectCount,
    aiAccuracyPct,
    confusionMatrix,
    gradeWisePerformance,
    casesNeedingImprovement,
  };
}

export function selectFiveSessionCases(level: TrainingStageId | "all"): TrainingCase[] {
  const pool = TRAINING_CASES.filter((c) => c.allowInBlindChallenge);
  if (level === "all") {
    // Pick representative cases across all grades 0..4
    const byGrade = [0, 1, 2, 3, 4]
      .map((g) => pool.find((c) => c.groundTruthGrade === g))
      .filter((c): c is TrainingCase => Boolean(c));
    if (byGrade.length === 5) return byGrade;
    return pool.slice(0, 5);
  }

  const primary = pool.filter((c) => c.stage === level);
  const secondary = pool.filter((c) => c.stage !== level);
  const combined = [...primary];
  for (const candidate of secondary) {
    if (combined.length >= 5) break;
    if (!combined.some((x) => x.id === candidate.id)) {
      combined.push(candidate);
    }
  }
  return combined.slice(0, 5);
}

export interface ServerProgressAnalytics {
  totalCasesAttempted: number;
  uniqueCasesCompleted: number;
  correctDiagnoses: number;
  diagnosticAccuracyPct: number | null;
  aiConcordancePct: number | null;
  consecutiveCorrect: number;
  bestConsecutiveCorrect: number;
  lesionAccuracyPct: number | null;
  sessionsCompleted: number;
  referableConcordancePct: number | null;
  currentLevel: TrainingStageId;
  completedLevels: TrainingStageId[];
  passingThreshold: number;
  minCasesPerStage: number;
  instructorUnlockAll: boolean;
  completedLearningTopics: string[];
  gradeWisePerformance: {
    grade: 0 | 1 | 2 | 3 | 4;
    label: string;
    attempts: number;
    correct: number;
    accuracyPct: number | null;
  }[];
  stages: Record<
    TrainingStageId,
    {
      stage: TrainingStageId;
      name: string;
      attemptsCount: number;
      uniqueCasesCount: number;
      correctCount: number;
      accuracyPct: number;
      unlocked: boolean;
      passed: boolean;
    }
  >;
  recentTrend: { index: number; label: string; accuracy: number; caseCode: string }[];
  recentAttempts: PersistedAttempt[];
  recentSessions: DiagnosticSessionRecord[];
}

export function computeServerAnalytics(store: PersistedTrainingStore): ServerProgressAnalytics {
  const { attempts, sessions, passingThreshold, minCasesPerStage, instructorUnlockAll } = store;

  const totalCasesAttempted = attempts.length;
  const uniqueCases = new Set(attempts.map((a) => a.caseId));
  const correctDiagnoses = attempts.filter((a) => a.isCorrect).length;
  const diagnosticAccuracyPct =
    totalCasesAttempted > 0 ? Math.round((correctDiagnoses / totalCasesAttempted) * 100) : null;

  const referableMatches = attempts.filter((a) => a.referableMatch).length;
  const referableConcordancePct =
    totalCasesAttempted > 0 ? Math.round((referableMatches / totalCasesAttempted) * 100) : null;

  const aiComparable = attempts.filter(
    (a) => a.aiGrade !== undefined && a.aiGrade !== null && a.userGrade !== undefined && !a.aiIsMock
  );
  const aiConcordant = aiComparable.filter((a) => a.aiGrade === a.userGrade).length;
  const aiConcordancePct =
    aiComparable.length > 0 ? Math.round((aiConcordant / aiComparable.length) * 100) : null;

  // Consecutive correct streak (most recent first)
  let consecutiveCorrect = 0;
  for (const att of attempts) {
    if (att.isCorrect) consecutiveCorrect += 1;
    else break;
  }

  let bestConsecutiveCorrect = 0;
  let running = 0;
  for (const att of [...attempts].reverse()) {
    if (att.isCorrect) {
      running += 1;
      if (running > bestConsecutiveCorrect) bestConsecutiveCorrect = running;
    } else {
      running = 0;
    }
  }

  const lesionAttempts = attempts.filter((a) => a.module === "spot_the_lesion" && a.lesionMetrics);
  const lesionAccuracyPct =
    lesionAttempts.length > 0
      ? Math.round(
          lesionAttempts.reduce(
            (sum, a) => sum + (a.lesionMetrics?.identificationAccuracyPct ?? 0),
            0
          ) / lesionAttempts.length
        )
      : null;

  const completedSessions = sessions.filter((s) => s.status === "completed");

  const gradeWisePerformance = ([0, 1, 2, 3, 4] as const).map((grade) => {
    const items = attempts.filter((a) => a.groundTruthGrade === grade);
    const correct = items.filter((a) => a.isCorrect).length;
    return {
      grade,
      label: GRADE_NAMES[grade],
      attempts: items.length,
      correct,
      accuracyPct: items.length > 0 ? Math.round((correct / items.length) * 100) : null,
    };
  });

  const buildStage = (stageId: TrainingStageId, priorPassed: boolean) => {
    const meta = TRAINING_STAGES.find((s) => s.id === stageId)!;
    const stageAtt = attempts.filter((a) => a.stage === stageId);
    const stageUnique = new Set(stageAtt.map((a) => a.caseId));
    const stageCorrect = stageAtt.filter((a) => a.isCorrect).length;
    const accuracyPct = stageAtt.length > 0 ? Math.round((stageCorrect / stageAtt.length) * 100) : 0;
    const passed = stageUnique.size >= minCasesPerStage && accuracyPct >= passingThreshold;
    const unlocked = stageId === 1 || instructorUnlockAll || priorPassed;

    return {
      stage: stageId,
      name: meta.name,
      attemptsCount: stageAtt.length,
      uniqueCasesCount: stageUnique.size,
      correctCount: stageCorrect,
      accuracyPct,
      unlocked,
      passed,
    };
  };

  const s1 = buildStage(1, true);
  const s2 = buildStage(2, s1.passed);
  const s3 = buildStage(3, s2.passed);

  const completedLevels: TrainingStageId[] = [];
  if (s1.passed) completedLevels.push(1);
  if (s2.passed) completedLevels.push(2);
  if (s3.passed) completedLevels.push(3);

  let currentLevel: TrainingStageId = 1;
  if (s3.unlocked && (s2.passed || s3.attemptsCount > 0)) currentLevel = 3;
  else if (s2.unlocked && (s1.passed || s2.attemptsCount > 0)) currentLevel = 2;

  const chronological = [...attempts].slice(0, 12).reverse();
  let runCorrect = 0;
  const recentTrend = chronological.map((att, idx) => {
    if (att.isCorrect) runCorrect += 1;
    return {
      index: idx + 1,
      label: `#${idx + 1}`,
      accuracy: Math.round((runCorrect / (idx + 1)) * 100),
      caseCode: att.caseCode,
    };
  });

  return {
    totalCasesAttempted,
    uniqueCasesCompleted: uniqueCases.size,
    correctDiagnoses,
    diagnosticAccuracyPct,
    aiConcordancePct,
    consecutiveCorrect,
    bestConsecutiveCorrect,
    lesionAccuracyPct,
    sessionsCompleted: completedSessions.length,
    referableConcordancePct,
    currentLevel,
    completedLevels,
    passingThreshold,
    minCasesPerStage,
    instructorUnlockAll,
    completedLearningTopics: store.completedLearningTopics,
    gradeWisePerformance,
    stages: { 1: s1, 2: s2, 3: s3 },
    recentTrend,
    recentAttempts: attempts.slice(0, 20),
    recentSessions: completedSessions.slice(0, 10),
  };
}
