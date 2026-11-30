import { NextResponse } from "next/server";
import {
  readTrainingStore,
  writeTrainingStore,
  buildSessionSummary,
  computeServerAnalytics,
} from "@/lib/training-server-store";

export async function POST(
  _req: Request,
  context: { params: { sessionId: string } }
) {
  try {
    const { store } = await readTrainingStore();
    const session = store.sessions.find((s) => s.id === context.params.sessionId);
    if (!session) {
      return NextResponse.json({ error: "Diagnostic session not found" }, { status: 404 });
    }

    const summary = buildSessionSummary(session.answers);
    session.status = "completed";
    session.completedAt = new Date().toISOString();
    session.summary = summary;

    await writeTrainingStore(store);
    const analytics = computeServerAnalytics(store);

    return NextResponse.json({ session, summary, analytics });
  } catch (err) {
    console.error("POST /api/training/session/[sessionId]/complete failed:", err);
    return NextResponse.json({ error: "Failed to complete diagnostic session" }, { status: 500 });
  }
}
