import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { stageByGrade } from "@/lib/dr-stages";

const createScreeningSchema = z.object({
  patientId: z.string().min(1).max(128),
  eyeSide: z.enum(["LEFT", "RIGHT"]),
  imageDataUrl: z
    .string()
    .min(1)
    .max(2_000_000, "Encoded preview image exceeds 2MB limit")
    .regex(
      /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/,
      "Invalid base64 retinal image data URL"
    ),
  grade: z.number().int().min(0).max(4),
  confidence: z.number().min(0).max(1),
  modelVersion: z.string().min(1).max(120),
});

export async function POST(req: Request) {
  const body = await req.json();
  const parsed = createScreeningSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid input" }, { status: 400 });
  }

  const { patientId, eyeSide, imageDataUrl, grade, confidence, modelVersion } = parsed.data;
  const stage = stageByGrade(grade);

  try {
    let targetPatientId = patientId;
    if (patientId === "demo-patient-id") {
      const existing = await prisma.patient.findFirst({ select: { id: true } });
      if (!existing) {
        return NextResponse.json(
          {
            id: `local-${Date.now()}`,
            patientId,
            drStage: stage.key,
            confidenceScore: confidence,
            recommendation: stage.recommendation,
            persisted: false,
            images: [{ imagePath: imageDataUrl, eyeSide }],
            analysis: { modelVersion },
          },
          { status: 201 }
        );
      }
      targetPatientId = existing.id;
    }

    const screening = await prisma.screeningRecord.create({
      data: {
        patientId: targetPatientId,
        drStage: stage.key,
        confidenceScore: confidence,
        recommendation: stage.recommendation,
        images: {
          create: [{ imagePath: imageDataUrl, eyeSide }],
        },
        analysis: {
          create: { modelVersion },
        },
      },
      include: { images: true, analysis: true },
    });

    return NextResponse.json({ ...screening, persisted: true }, { status: 201 });
  } catch {
    return NextResponse.json(
      {
        id: `local-${Date.now()}`,
        patientId,
        drStage: stage.key,
        confidenceScore: confidence,
        recommendation: stage.recommendation,
        persisted: false,
        images: [{ imagePath: imageDataUrl, eyeSide }],
        analysis: { modelVersion },
      },
      { status: 201 }
    );
  }
}
