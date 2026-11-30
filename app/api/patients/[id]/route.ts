import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const patient = await prisma.patient
    .findUnique({
      where: { id: params.id },
      include: {
        screenings: {
          orderBy: { screeningDate: "desc" },
          include: { images: true, analysis: true, sentToDoctor: { select: { name: true, email: true } } },
        },
      },
    })
    .catch(() => null);

  if (!patient) return NextResponse.json({ error: "Patient not found" }, { status: 404 });
  return NextResponse.json(patient);
}

const updateSchema = z.object({
  name: z.string().min(2).optional(),
  age: z.number().int().min(0).max(130).optional(),
  gender: z.string().min(1).optional(),
  diabetesDuration: z.number().int().min(0).optional(),
  contactNumber: z.string().optional(),
});

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const body = await req.json();
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid input" }, { status: 400 });
  }

  try {
    const updated = await prisma.patient.update({ where: { id: params.id }, data: parsed.data });
    return NextResponse.json(updated);
  } catch {
    return NextResponse.json({ error: "Unable to update patient record" }, { status: 500 });
  }
}

export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  try {
    await prisma.patient.delete({ where: { id: params.id } });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Unable to delete patient record" }, { status: 500 });
  }
}
