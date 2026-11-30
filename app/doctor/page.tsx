import Link from "next/link";
import PatientTable from "@/components/patient-table";
import { DoctorMascot } from "@/components/mascots/drishai-mascots";

export default function DoctorHome() {
  return (
    <div className="space-y-6">
      <div className="card flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between bg-gradient-to-r from-white via-[#EFF6FF]/60 to-white">
        <div className="flex items-center gap-4">
          <DoctorMascot size="sm" interactive={true} syncWithChatbot={true} className="shrink-0" />
          <div className="animate-fade-up">
            <h1 className="font-display text-2xl text-slate-900 dark:text-white">
              Clinician Patient Workspace
            </h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Manage patient screening records or jump directly into priority triage.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Link href="/doctor/triage" className="btn-secondary">
            Priority Triage Queue
          </Link>
          <Link href="/doctor/patients/new" className="btn-primary">
            + New Patient
          </Link>
        </div>
      </div>

      <div className="animate-fade-up" style={{ animationDelay: "60ms" }}>
        <PatientTable basePath="/doctor/patients" />
      </div>
    </div>
  );
}
