import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const screening = await prisma.screeningRecord
    .findUnique({
      where: { id: params.id },
      include: {
        images: true,
        analysis: true,
        patient: true,
        sentToDoctor: { select: { id: true, name: true, email: true } },
      },
    })
    .catch(() => null);

  if (!screening) return NextResponse.json({ error: "Not found" }, { status: 404 });

  return NextResponse.json(screening);
}

const sendSchema = z.object({ doctorId: z.string() });

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const screening = await prisma.screeningRecord
    .findUnique({ where: { id: params.id } })
    .catch(() => null);

  if (!screening) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const body = await req.json();
  const parsed = sendSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "doctorId is required" }, { status: 400 });
  }

  const doctor = await prisma.user.findUnique({
    where: { id: parsed.data.doctorId },
    include: { role: true },
  });
  if (!doctor || doctor.role.name !== "DOCTOR") {
    return NextResponse.json({ error: "Selected clinician is not a doctor" }, { status: 400 });
  }

  const updated = await prisma.screeningRecord.update({
    where: { id: params.id },
    data: { sentToDoctorId: doctor.id, sentAt: new Date() },
  });

  return NextResponse.json(updated);
}
