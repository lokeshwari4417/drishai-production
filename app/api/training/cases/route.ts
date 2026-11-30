import { NextResponse } from "next/server";
import { TRAINING_CASES, stripCaseSpoilers } from "@/lib/training-cases";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  if (searchParams.get("simulateError") === "1") {
    return NextResponse.json(
      { error: "Simulated training cases API failure for error-state verification." },
      { status: 500 }
    );
  }

  const stageParam = searchParams.get("stage");
  const moduleParam = searchParams.get("module"); // "spot" | "blind"
  const blind = searchParams.get("blind") === "true";

  let cases = [...TRAINING_CASES];

  if (stageParam && ["1", "2", "3"].includes(stageParam)) {
    const stageNum = Number(stageParam);
    cases = cases.filter((c) => c.stage === stageNum);
  }

  if (moduleParam === "spot") {
    cases = cases.filter((c) => c.allowInImageAnalysis);
  } else if (moduleParam === "blind") {
    cases = cases.filter((c) => c.allowInBlindChallenge);
  }

  return NextResponse.json({
    count: cases.length,
    blind,
    cases: blind ? cases.map(stripCaseSpoilers) : cases,
  });
}
