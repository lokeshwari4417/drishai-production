import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

const blockSchema = z.object({
  isBlocked: z.boolean(),
});

export async function PATCH(
  req: Request,
  { params }: { params: { id: string } }
) {
  try {
    const body = await req.json();
    const parsed = blockSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "isBlocked boolean field is required" },
        { status: 400 }
      );
    }

    const targetUser = await prisma.user.findUnique({
      where: { id: params.id },
    });

    if (!targetUser) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const { isBlocked } = parsed.data;

    const updatedUser = await prisma.user.update({
      where: { id: params.id },
      data: { isBlocked },
    });

    return NextResponse.json({
      id: updatedUser.id,
      email: updatedUser.email,
      isBlocked: updatedUser.isBlocked,
    });
  } catch (err) {
    console.error("Block API error:", err);
    return NextResponse.json(
      { error: "Failed to toggle block status" },
      { status: 500 }
    );
  }
}
