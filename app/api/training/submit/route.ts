import { NextResponse } from "next/server";
import { z } from "zod";
import { TRAINING_CASES } from "@/lib/training-cases";
import {
  readTrainingStore,
  writeTrainingStore,
  computeServerAnalytics,
} from "@/lib/training-server-store";

const submitSchema = z.object({
  caseId: z.string().min(1),
  userGrade: z.number().int().min(0).max(4),
  aiGrade: z.number().int().min(0).max(4).nullable().optional(),
  aiConfidence: z.number().min(0).max(1).nullable().optional(),
  aiIsMock: z.boolean().optional().default(false),
  sessionId: z.string().optional(),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = submitSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid submission payload" },
        { status: 400 }
      );
    }

    const { caseId, userGrade, aiGrade, aiConfidence, aiIsMock, sessionId } = parsed.data;
    const trainingCase = TRAINING_CASES.find((c) => c.id === caseId);
    if (!trainingCase) {
      return NextResponse.json({ error: "Case not found" }, { status: 404 });
    }

    const { store } = await readTrainingStore();

    const truthGrade = trainingCase.groundTruthGrade;
    const userCorrect = userGrade === truthGrade;
    const gradeDelta = Math.abs(userGrade - truthGrade);
    const referableMatch = (userGrade >= 2) === (truthGrade >= 2);
    const normalizedAiGrade = aiGrade ?? null;
    const aiCorrect =
      normalizedAiGrade !== null && !aiIsMock ? normalizedAiGrade === truthGrade : null;

    const attempt = {
      id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      timestamp: new Date().toISOString(),
      module: "human_vs_ai" as const,
      sessionId,
      caseId: trainingCase.id,
      caseCode: trainingCase.caseCode,
      caseTitle: trainingCase.title,
      stage: trainingCase.stage,
      groundTruthGrade: truthGrade,
      userGrade: userGrade as 0 | 1 | 2 | 3 | 4,
      aiGrade: normalizedAiGrade as 0 | 1 | 2 | 3 | 4 | null,
      aiConfidence: aiConfidence ?? null,
      aiIsMock,
      isCorrect: userCorrect,
      referableMatch,
      gradeDelta,
    };

    store.attempts = [attempt, ...store.attempts].slice(0, 300);

    // Update active 5-case diagnostic session if sessionId provided
    if (sessionId) {
      const session = store.sessions.find((s) => s.id === sessionId);
      if (session) {
        const existingIdx = session.answers.findIndex((a) => a.caseId === trainingCase.id);
        const outcome = {
          caseId: trainingCase.id,
          caseCode: trainingCase.caseCode,
          caseTitle: trainingCase.title,
          imagePath: trainingCase.imagePath,
          userGrade: userGrade as 0 | 1 | 2 | 3 | 4,
          aiGrade: normalizedAiGrade as 0 | 1 | 2 | 3 | 4 | null,
          aiConfidence: aiConfidence ?? null,
          aiIsMock,
          groundTruthGrade: truthGrade,
          userCorrect,
          aiCorrect,
          gradeDelta,
          submittedAt: attempt.timestamp,
        };
        if (existingIdx >= 0) session.answers[existingIdx] = outcome;
        else session.answers.push(outcome);
      }
    }

    const { storageBackend } = await writeTrainingStore(store);
    const analytics = computeServerAnalytics(store);

    return NextResponse.json({
      attempt,
      revealedCase: trainingCase,
      evaluation: {
        userGrade,
        groundTruthGrade: truthGrade,
        groundTruthLabel: trainingCase.groundTruthLabel,
        userCorrect,
        aiCorrect,
        gradeDelta,
        referableMatch,
      },
      analytics,
      storageBackend,
    });
  } catch (err) {
    console.error("POST /api/training/submit failed:", err);
    return NextResponse.json({ error: "Failed to process diagnostic submission" }, { status: 500 });
  }
}
