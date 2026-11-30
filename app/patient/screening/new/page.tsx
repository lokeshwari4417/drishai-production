import { prisma } from "@/lib/prisma";
import ScreeningWizard from "./screening-wizard";

export const dynamic = "force-dynamic";

export default async function NewScreeningPage() {
  const patient = await prisma.patient.findFirst({ orderBy: { createdAt: "asc" } }).catch(() => null);

  // Fallback to local on-device patient profile when database is empty or unreachable
  const currentPatient = patient ?? {
    id: "demo-patient-id",
    name: "On-Device Screening Profile",
  };

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-6">
        <h1 className="text-3xl font-bold tracking-tight text-neutral-900 dark:text-neutral-50">New Retinal Screening</h1>
        <p className="mt-2 text-neutral-500 dark:text-neutral-400">
          Submit retinal fundus scans to run the AI diabetic retinopathy analysis.
        </p>
      </div>

      <ScreeningWizard patientId={currentPatient.id} patientName={currentPatient.name} />
    </div>
  );
}
