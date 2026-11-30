import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const search = url.searchParams.get("search") || "";
  const roleName = url.searchParams.get("role") || "";

  const where: Record<string, unknown> = {};

  if (search) {
    where.OR = [
      { name: { contains: search } },
      { email: { contains: search } },
    ];
  }

  if (roleName) {
    where.role = {
      name: roleName,
    };
  }

  try {
    const dbUsers = await prisma.user.findMany({
      where,
      include: {
        role: true,
        _count: { select: { createdPatients: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    const users = dbUsers.map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      role: u.role.name,
      isBlocked: u.isBlocked,
      createdAt: u.createdAt,
      _count: u._count,
    }));

    return NextResponse.json(users);
  } catch {
    return NextResponse.json([]);
  }
}
