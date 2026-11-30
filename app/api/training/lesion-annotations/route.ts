import { NextResponse } from "next/server";
import { z } from "zod";
import { TRAINING_CASES } from "@/lib/training-cases";
import {
  readTrainingStore,
  writeTrainingStore,
  evaluateLesionAnnotations,
  computeServerAnalytics,
} from "@/lib/training-server-store";

const annotationSchema = z.object({
  id: z.string().optional(),
  category: z.enum([
    "microaneurysm",
    "hemorrhage",
    "hard_exudate",
    "cotton_wool_spot",
    "neovascularization",
  ]),
  shape: z.enum(["circle", "box"]).default("circle"),
  x: z.number().min(0).max(1),
  y: z.number().min(0).max(1),
  r: z.number().min(0.005).max(0.5).optional(),
  w: z.number().min(0.01).max(1).optional(),
  h: z.number().min(0.01).max(1).optional(),
});

const payloadSchema = z.object({
  caseId: z.string().min(1),
  annotations: z.array(annotationSchema),
  declaredNormal: z.boolean().default(false),
  aiGrade: z.number().int().min(0).max(4).nullable().optional(),
  aiConfidence: z.number().min(0).max(1).nullable().optional(),
  aiIsMock: z.boolean().optional().default(false),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = payloadSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid lesion annotation payload" },
        { status: 400 }
      );
    }

    const { caseId, annotations, declaredNormal, aiGrade, aiConfidence, aiIsMock } = parsed.data;
    if (!declaredNormal && annotations.length === 0) {
      return NextResponse.json(
        { error: "Place at least one lesion annotation or mark the retina as normal." },
        { status: 400 }
      );
    }

    const trainingCase = TRAINING_CASES.find((c) => c.id === caseId);
    if (!trainingCase) {
      return NextResponse.json({ error: "Training case not found" }, { status: 404 });
    }

    const evaluation = evaluateLesionAnnotations(trainingCase, annotations, declaredNormal);
    const { store } = await readTrainingStore();

    const attempt = {
      id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      timestamp: new Date().toISOString(),
      module: "spot_the_lesion" as const,
      caseId: trainingCase.id,
      caseCode: trainingCase.caseCode,
      caseTitle: trainingCase.title,
      stage: trainingCase.stage,
      groundTruthGrade: trainingCase.groundTruthGrade,
      aiGrade: (aiGrade ?? null) as 0 | 1 | 2 | 3 | 4 | null,
      aiConfidence: aiConfidence ?? null,
      aiIsMock,
      isCorrect: evaluation.passed,
      referableMatch: trainingCase.isHealthyBaseline
        ? declaredNormal
        : !declaredNormal && annotations.length > 0,
      lesionMetrics: evaluation,
    };

    store.attempts = [attempt, ...store.attempts].slice(0, 300);
    const { storageBackend } = await writeTrainingStore(store);
    const analytics = computeServerAnalytics(store);

    return NextResponse.json({
      attempt,
      evaluation,
      revealedCase: trainingCase,
      analytics,
      storageBackend,
    });
  } catch (err) {
    console.error("POST /api/training/lesion-annotations failed:", err);
    return NextResponse.json(
      { error: "Failed to evaluate lesion annotations" },
      { status: 500 }
    );
  }
}
