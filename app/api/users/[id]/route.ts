import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

const updateSchema = z.object({
  role: z.enum(["PATIENT", "DOCTOR", "NGO", "ADMIN"]),
});

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  try {
    const body = await req.json();
    const parsed = updateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "A valid role is required" }, { status: 400 });
    }

    const roleRecord = await prisma.role.findUnique({
      where: { name: parsed.data.role },
    });

    if (!roleRecord) {
      return NextResponse.json({ error: "Role not found" }, { status: 400 });
    }

    const updated = await prisma.user.update({
      where: { id: params.id },
      data: { roleId: roleRecord.id },
      include: { role: true },
    });

    return NextResponse.json({ id: updated.id, role: updated.role.name });
  } catch (err) {
    console.error("PATCH user role error:", err);
    return NextResponse.json({ error: "Failed to update role" }, { status: 500 });
  }
}

export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  try {
    await prisma.user.delete({ where: { id: params.id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("DELETE user error:", err);
    return NextResponse.json({ error: "Failed to delete clinician record" }, { status: 500 });
  }
}
