import { prisma } from "@/lib/prisma";

export type AppRole = "PATIENT" | "DOCTOR" | "NGO" | "ADMIN";

export interface LocalActor {
  id: string;
  name: string;
  email: string;
  role: AppRole;
}

const DEFAULT_ACTORS: Record<AppRole, LocalActor> = {
  PATIENT: {
    id: "local-patient-device",
    name: "On-Device Patient",
    email: "patient@local.drishai",
    role: "PATIENT",
  },
  DOCTOR: {
    id: "local-doctor-device",
    name: "Dr. Screening Clinician",
    email: "doctor@local.drishai",
    role: "DOCTOR",
  },
  NGO: {
    id: "local-ngo-device",
    name: "Community Screening Coordinator",
    email: "ngo@local.drishai",
    role: "NGO",
  },
  ADMIN: {
    id: "local-admin-device",
    name: "Clinical Operations",
    email: "ops@local.drishai",
    role: "ADMIN",
  },
};

export async function getLocalActor(preferredRole: AppRole = "PATIENT"): Promise<LocalActor> {
  try {
    const user = await prisma.user.findFirst({
      where: { role: { name: preferredRole } },
      include: { role: true },
      orderBy: { createdAt: "asc" },
    });

    if (user) {
      return {
        id: user.id,
        name: user.name,
        email: user.email,
        role: (user.role.name as AppRole) || preferredRole,
      };
    }

    const fallbackUser = await prisma.user.findFirst({
      include: { role: true },
      orderBy: { createdAt: "asc" },
    });

    if (fallbackUser) {
      return {
        id: fallbackUser.id,
        name: fallbackUser.name,
        email: fallbackUser.email,
        role: preferredRole,
      };
    }
  } catch {
    // Database unreachable or unconfigured; use direct on-device context.
  }

  return DEFAULT_ACTORS[preferredRole];
}

export async function resolveDbUserId(preferredRole: AppRole = "DOCTOR"): Promise<string | null> {
  try {
    const preferred = await prisma.user.findFirst({
      where: { role: { name: preferredRole } },
      select: { id: true },
      orderBy: { createdAt: "asc" },
    });
    if (preferred) return preferred.id;

    const anyUser = await prisma.user.findFirst({
      select: { id: true },
      orderBy: { createdAt: "asc" },
    });
    return anyUser?.id ?? null;
  } catch {
    return null;
  }
}
