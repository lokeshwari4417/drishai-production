import { NextResponse } from "next/server";
import { TRAINING_CASES, stripCaseSpoilers } from "@/lib/training-cases";
import { readTrainingStore } from "@/lib/training-server-store";

export async function GET(
  _req: Request,
  context: { params: { sessionId: string } }
) {
  const { store } = await readTrainingStore();
  const session = store.sessions.find((s) => s.id === context.params.sessionId);
  if (!session) {
    return NextResponse.json({ error: "Diagnostic session not found" }, { status: 404 });
  }

  const cases = session.caseIds
    .map((id) => TRAINING_CASES.find((c) => c.id === id))
    .filter((c): c is NonNullable<typeof c> => Boolean(c))
    .map((c) => {
      const answered = session.answers.some((a) => a.caseId === c.id);
      return answered || session.status === "completed" ? c : stripCaseSpoilers(c);
    });

  return NextResponse.json({ session, cases });
}
