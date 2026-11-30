import { prisma } from "@/lib/prisma";
import ScanUpload from "@/components/scan-upload";

export const dynamic = "force-dynamic";

export default async function PatientScanPage() {
  const patient = await prisma.patient.findFirst({ orderBy: { createdAt: "asc" } }).catch(() => null);

  // Fallback to local on-device patient profile when database is empty or unreachable
  const patientId = patient?.id ?? "demo-patient-id";

  return (
    <div>
      <h1 className="text-2xl font-semibold text-neutral-900 dark:text-neutral-50">New scan</h1>
      <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">Capture or upload a retinal fundus image to screen for diabetic retinopathy.</p>
      <div className="mt-6">
        <ScanUpload patientId={patientId} reportBasePath="/patient/history" />
      </div>
    </div>
  );
}
