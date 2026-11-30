import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { MaxHeap } from "@/lib/priority-queue";

export const dynamic = "force-dynamic";

interface TriageItem {
  screeningId: string;
  patientId: string;
  patientName: string;
  drStage: string | null;
  grade: number;
  confidenceScore: number | null;
  screeningDate: Date;
  imagePath: string | null;
}

const GRADE_BY_STAGE: Record<string, number> = {
  NO_DR: 0,
  MILD: 1,
  MODERATE: 2,
  SEVERE: 3,
  PROLIFERATIVE: 4,
};

export async function GET() {
  const screenings = await prisma.screeningRecord
    .findMany({
      where: {
        drStage: { not: null },
      },
      include: { patient: true, images: { take: 1 } },
      orderBy: { screeningDate: "desc" },
      take: 200,
    })
    .catch(() => []);

  // Build a max-heap keyed on severity (primary) + confidence (secondary) — O(log n) per insert.
  const heap = new MaxHeap<TriageItem>((item) => item.grade * 10 + (item.confidenceScore ?? 0));

  for (const s of screenings) {
    heap.insert({
      screeningId: s.id,
      patientId: s.patientId,
      patientName: s.patient.name,
      drStage: s.drStage,
      grade: s.drStage ? GRADE_BY_STAGE[s.drStage] ?? 0 : 0,
      confidenceScore: s.confidenceScore,
      screeningDate: s.screeningDate,
      imagePath: s.images[0]?.imagePath ?? null,
    });
  }

  return NextResponse.json(heap.toSortedArray());
}
