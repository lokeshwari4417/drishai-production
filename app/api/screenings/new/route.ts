import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { stageByKey, type DrStageKey } from "@/lib/dr-stages";
import fs from "fs/promises";
import path from "path";

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB

const metaSchema = z.object({
  patientId: z.string().min(1).max(128),
  drStage: z.enum(["NO_DR", "MILD", "MODERATE", "SEVERE", "PROLIFERATIVE"]),
  confidenceScore: z.coerce.number().min(0).max(1),
  modelVersion: z.string().min(1).max(120),
  recommendation: z.string().max(1000).optional(),
  heatmapDataUrl: z
    .string()
    .max(2_000_000)
    .regex(/^data:image\/png;base64,[A-Za-z0-9+/=]+$/)
    .optional(),
});

/** Validates binary image headers instead of trusting filenames or extensions. */
function detectSafeImageExt(buf: Buffer): ".png" | ".jpg" | ".webp" | null {
  if (buf.length < 12) return null;
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    return ".png";
  }
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return ".jpg";
  }
  if (
    buf.subarray(0, 4).toString("ascii") === "RIFF" &&
    buf.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return ".webp";
  }
  return null;
}

async function readAndValidateUpload(file: File): Promise<{ buffer: Buffer; ext: ".png" | ".jpg" | ".webp" } | { error: string }> {
  if (file.size <= 0 || file.size > MAX_UPLOAD_BYTES) {
    return { error: "Each retinal image must be non-empty and under 10 MB." };
  }
  const buffer = Buffer.from(await file.arrayBuffer());
  const ext = detectSafeImageExt(buffer);
  if (!ext) {
    return { error: "Unsupported or corrupted image file. Upload valid PNG, JPEG, or WebP files only." };
  }
  return { buffer, ext };
}

export async function POST(req: Request) {
  try {
    const formData = await req.formData();
    const rawMeta = {
      patientId: formData.get("patientId"),
      drStage: formData.get("drStage"),
      confidenceScore: formData.get("confidenceScore"),
      modelVersion: formData.get("modelVersion"),
      recommendation: formData.get("recommendation") || undefined,
      heatmapDataUrl: formData.get("heatmapDataUrl") || undefined,
    };

    const parsedMeta = metaSchema.safeParse(rawMeta);
    if (!parsedMeta.success) {
      return NextResponse.json(
        { error: parsedMeta.error.issues[0]?.message ?? "Valid ML inference result (drStage, confidenceScore, modelVersion) is required." },
        { status: 400 }
      );
    }

    const leftFile = formData.get("leftImage") as File | null;
    const rightFile = formData.get("rightImage") as File | null;

    if ((!leftFile || leftFile.size === 0) && (!rightFile || rightFile.size === 0)) {
      return NextResponse.json({ error: "At least one retinal scan image is required." }, { status: 400 });
    }

    const validatedLeft = leftFile && leftFile.size > 0 ? await readAndValidateUpload(leftFile) : null;
    if (validatedLeft && "error" in validatedLeft) {
      return NextResponse.json({ error: validatedLeft.error }, { status: 400 });
    }

    const validatedRight = rightFile && rightFile.size > 0 ? await readAndValidateUpload(rightFile) : null;
    if (validatedRight && "error" in validatedRight) {
      return NextResponse.json({ error: validatedRight.error }, { status: 400 });
    }

    const { patientId, drStage, confidenceScore, modelVersion, heatmapDataUrl } = parsedMeta.data;
    const stageMeta = stageByKey(drStage as DrStageKey);
    const recommendation = parsedMeta.data.recommendation || stageMeta.recommendation;

    // Resolve database target if available; degrade cleanly to client-local persistence otherwise.
    let targetPatientId: string | null = patientId;
    try {
      if (targetPatientId === "demo-patient-id") {
        const existing = await prisma.patient.findFirst({ select: { id: true } });
        targetPatientId = existing?.id ?? null;
      } else {
        const match = await prisma.patient.findUnique({ where: { id: targetPatientId }, select: { id: true } });
        if (!match) targetPatientId = null;
      }
    } catch {
      targetPatientId = null;
    }

    if (!targetPatientId) {
      const localId = `local-${Date.now()}`;
      return NextResponse.json(
        {
          success: true,
          persisted: false,
          screeningId: localId,
          drStage,
          confidenceScore,
          modelVersion,
          recommendation,
        },
        { status: 201 }
      );
    }

    const uploadsDir = path.join(process.cwd(), "public", "uploads");
    await fs.mkdir(uploadsDir, { recursive: true });

    const screening = await prisma.screeningRecord.create({
      data: {
        patientId: targetPatientId,
        drStage,
        confidenceScore,
        recommendation,
      },
    });

    async function persistImage(
      validated: { buffer: Buffer; ext: ".png" | ".jpg" | ".webp" },
      eyeSide: "LEFT" | "RIGHT"
    ) {
      const safeId = screening.id.replace(/[^a-zA-Z0-9_-]/g, "");
      const filename = `${safeId}_${eyeSide.toLowerCase()}_${Date.now()}${validated.ext}`;
      await fs.writeFile(path.join(uploadsDir, filename), validated.buffer);

      return prisma.retinalImage.create({
        data: {
          imagePath: `/uploads/${filename}`,
          eyeSide,
          screeningId: screening.id,
        },
      });
    }

    if (validatedLeft && !("error" in validatedLeft)) {
      await persistImage(validatedLeft, "LEFT");
    }
    if (validatedRight && !("error" in validatedRight)) {
      await persistImage(validatedRight, "RIGHT");
    }

    let heatmapPath: string | null = null;
    if (heatmapDataUrl) {
      const base64 = heatmapDataUrl.replace(/^data:image\/png;base64,/, "");
      const heatmapFilename = `heatmap_${screening.id.replace(/[^a-zA-Z0-9_-]/g, "")}_${Date.now()}.png`;
      await fs.writeFile(path.join(uploadsDir, heatmapFilename), Buffer.from(base64, "base64"));
      heatmapPath = `/uploads/${heatmapFilename}`;
    }

    await prisma.aiAnalysis.create({
      data: {
        modelVersion,
        heatmapPath,
        screeningId: screening.id,
      },
    });

    return NextResponse.json(
      {
        success: true,
        persisted: true,
        screeningId: screening.id,
        drStage,
        confidenceScore,
        modelVersion,
        recommendation,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Screening creation error:", error);
    return NextResponse.json({ error: "Failed to process screening request." }, { status: 500 });
  }
}
