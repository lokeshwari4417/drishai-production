import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const [
      totalUsers,
      totalPatients,
      totalScreenings,
      referredScreenings,
      recentActivities,
      dbRoles,
      stageGroups,
    ] = await Promise.all([
      prisma.user.count(),
      prisma.patient.count(),
      prisma.screeningRecord.count(),
      prisma.screeningRecord.count({ where: { sentToDoctorId: { not: null } } }),
      prisma.activityLog.findMany({
        where: {
          NOT: {
            action: { in: ["LOGIN", "OTP_VERIFIED", "LOGIN_FAILED", "PASSWORD_RESET"] },
          },
        },
        orderBy: { createdAt: "desc" },
        take: 6,
        include: {
          user: {
            select: { name: true, email: true },
          },
        },
      }),
      prisma.role.findMany({
        include: {
          _count: { select: { users: true } },
        },
      }),
      prisma.screeningRecord.groupBy({
        by: ["drStage"],
        _count: { _all: true },
      }),
    ]);

    const rolesDistribution = dbRoles.reduce((acc: Record<string, number>, r) => {
      acc[r.name] = r._count.users;
      return acc;
    }, {});

    const severityBreakdown = stageGroups.reduce((acc: Record<string, number>, g) => {
      if (g.drStage) acc[g.drStage] = g._count._all;
      return acc;
    }, {});

    return NextResponse.json({
      dbConnected: true,
      summary: {
        users: totalUsers,
        patients: totalPatients,
        screenings: totalScreenings,
        referredScreenings,
      },
      rolesDistribution,
      severityBreakdown,
      recentActivities,
    });
  } catch {
    return NextResponse.json({
      dbConnected: false,
      summary: {
        users: 0,
        patients: 0,
        screenings: 0,
        referredScreenings: 0,
      },
      rolesDistribution: {},
      severityBreakdown: {},
      recentActivities: [],
    });
  }
}
