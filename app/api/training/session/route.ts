import { NextResponse } from "next/server";
import { z } from "zod";
import { stripCaseSpoilers } from "@/lib/training-cases";
import {
  readTrainingStore,
  writeTrainingStore,
  selectFiveSessionCases,
} from "@/lib/training-server-store";

const createSessionSchema = z.object({
  level: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal("all")]).default("all"),
});

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const parsed = createSessionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid session configuration" }, { status: 400 });
    }

    const selectedCases = selectFiveSessionCases(parsed.data.level);
    const session = {
      id: `sess-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      level: parsed.data.level,
      caseIds: selectedCases.map((c) => c.id),
      status: "in_progress" as const,
      createdAt: new Date().toISOString(),
      answers: [],
    };

    const { store } = await readTrainingStore();
    store.sessions = [session, ...store.sessions].slice(0, 50);
    await writeTrainingStore(store);

    return NextResponse.json(
      {
        session,
        cases: selectedCases.map(stripCaseSpoilers),
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("POST /api/training/session failed:", err);
    return NextResponse.json({ error: "Could not start diagnostic session" }, { status: 500 });
  }
}
