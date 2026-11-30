import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  const doctors = await prisma.user
    .findMany({
      where: { role: { name: "DOCTOR" } },
      select: { id: true, name: true, email: true },
      orderBy: { name: "asc" },
    })
    .catch(() => []);

  return NextResponse.json(doctors);
}
