import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { resolveDbUserId } from "@/lib/local-context";

const schema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters").optional(),
  phoneNumber: z.string().optional(),
  age: z.number().int().min(0).max(130).optional(),
  gender: z.string().min(1).optional(),
  contactNumber: z.string().optional(),
});

export async function PATCH(req: Request) {
  try {
    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid input" },
        { status: 400 }
      );
    }

    const { name, phoneNumber, age, gender, contactNumber } = parsed.data;
    const userId = await resolveDbUserId("PATIENT");

    if (!userId) {
      return NextResponse.json({ success: true, persisted: false, name });
    }

    const userUpdate: Record<string, unknown> = {};
    if (name) userUpdate.name = name;
    if (phoneNumber !== undefined) userUpdate.phoneNumber = phoneNumber;

    const updatedUser = await prisma.user.update({
      where: { id: userId },
      data: userUpdate,
    });

    const patient = await prisma.patient.findFirst({
      where: { OR: [{ userId }, { createdById: userId }] },
    });

    if (patient) {
      await prisma.patient.update({
        where: { id: patient.id },
        data: {
          name: name || patient.name,
          age: age !== undefined ? age : patient.age,
          gender: gender || patient.gender,
          contactNumber: contactNumber !== undefined ? contactNumber : patient.contactNumber,
        },
      });
    }

    return NextResponse.json({
      success: true,
      persisted: true,
      name: updatedUser.name,
    });
  } catch (err) {
    console.error("PATCH profile error:", err);
    return NextResponse.json({ error: "Failed to save local preferences" }, { status: 500 });
  }
}
