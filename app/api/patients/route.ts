import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { resolveDbUserId } from "@/lib/local-context";

const createPatientSchema = z.object({
  name: z.string().min(2),
  age: z.number().int().min(0).max(130),
  gender: z.string().min(1),
  diabetesDuration: z.number().int().min(0).optional(),
  contactNumber: z.string().optional(),
});

// GET /api/patients?search=... — returns patients managed on this device/database.
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const search = searchParams.get("search")?.trim();

  const patients = await prisma.patient
    .findMany({
      where: search ? { name: { contains: search } } : undefined,
      orderBy: { createdAt: "desc" },
      include: {
        screenings: {
          orderBy: { screeningDate: "desc" },
          take: 1,
        },
      },
    })
    .catch(() => []);

  return NextResponse.json(patients);
}

// POST /api/patients — create a new patient record directly without login.
export async function POST(req: Request) {
  const body = await req.json();
  const parsed = createPatientSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid input" }, { status: 400 });
  }

  const createdById = await resolveDbUserId("DOCTOR");
  if (!createdById) {
    return NextResponse.json(
      { error: "Database is unavailable on this device. You can still run instant AI screening directly from Patient Scan." },
      { status: 503 }
    );
  }

  try {
    const patient = await prisma.patient.create({
      data: { ...parsed.data, createdById },
    });
    return NextResponse.json(patient, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Could not save patient record" }, { status: 500 });
  }
}
