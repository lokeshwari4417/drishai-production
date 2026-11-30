import { NextResponse } from "next/server";
import { z } from "zod";
import {
  readTrainingStore,
  writeTrainingStore,
  computeServerAnalytics,
} from "@/lib/training-server-store";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  if (searchParams.get("simulateError") === "1") {
    return NextResponse.json(
      { error: "Simulated progress endpoint error." },
      { status: 500 }
    );
  }

  const { store, storageBackend } = await readTrainingStore();
  const analytics = computeServerAnalytics(store);

  return NextResponse.json({
    persistenceMode: storageBackend,
    mysqlNote:
      "MySQL relational persistence requires a TrainingAttempt/TrainingSession Prisma migration and valid DATABASE_URL credentials; using local server JSON persistence seamlessly in the interim.",
    analytics,
  });
}

const patchSchema = z.object({
  passingThreshold: z.number().int().min(50).max(100).optional(),
  minCasesPerStage: z.number().int().min(1).max(5).optional(),
  instructorUnlockAll: z.boolean().optional(),
  toggleLearningTopicId: z.string().optional(),
});

export async function PATCH(req: Request) {
  try {
    const body = await req.json();
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid settings update" },
        { status: 400 }
      );
    }

    const { store } = await readTrainingStore();
    if (parsed.data.passingThreshold !== undefined) {
      store.passingThreshold = parsed.data.passingThreshold;
    }
    if (parsed.data.minCasesPerStage !== undefined) {
      store.minCasesPerStage = parsed.data.minCasesPerStage;
    }
    if (parsed.data.instructorUnlockAll !== undefined) {
      store.instructorUnlockAll = parsed.data.instructorUnlockAll;
    }
    if (parsed.data.toggleLearningTopicId) {
      const id = parsed.data.toggleLearningTopicId;
      if (store.completedLearningTopics.includes(id)) {
        store.completedLearningTopics = store.completedLearningTopics.filter((t) => t !== id);
      } else {
        store.completedLearningTopics = [...store.completedLearningTopics, id];
      }
    }

    const { storageBackend } = await writeTrainingStore(store);
    const analytics = computeServerAnalytics(store);

    return NextResponse.json({ persistenceMode: storageBackend, analytics });
  } catch {
    return NextResponse.json({ error: "Failed to update training progress" }, { status: 500 });
  }
}

export async function DELETE() {
  const { storageBackend } = await writeTrainingStore({
    attempts: [],
    sessions: [],
    passingThreshold: 75,
    minCasesPerStage: 2,
    instructorUnlockAll: false,
    completedLearningTopics: [],
  });
  const { store } = await readTrainingStore();
  return NextResponse.json({
    persistenceMode: storageBackend,
    analytics: computeServerAnalytics(store),
  });
}
