import { NextResponse } from "next/server";
import { TRAINING_CASES, stripCaseSpoilers } from "@/lib/training-cases";

export async function GET(
  req: Request,
  context: { params: { caseId: string } }
) {
  const { searchParams } = new URL(req.url);
  if (searchParams.get("simulateError") === "1") {
    return NextResponse.json(
      { error: "Simulated case retrieval failure." },
      { status: 500 }
    );
  }

  const found = TRAINING_CASES.find((c) => c.id === context.params.caseId);
  if (!found) {
    return NextResponse.json({ error: "Training case not found" }, { status: 404 });
  }

  const blind = searchParams.get("blind") === "true";
  return NextResponse.json({
    blind,
    case: blind ? stripCaseSpoilers(found) : found,
  });
}
