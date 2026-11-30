import Link from "next/link";
import PatientTable from "@/components/patient-table";
import { CareCompanionMascot } from "@/components/mascots/drishai-mascots";

export default function NgoHome() {
  return (
    <div className="space-y-6">
      <div className="card flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between bg-gradient-to-r from-white via-[#F0FDFA]/70 to-white">
        <div className="flex items-center gap-4">
          <CareCompanionMascot size="sm" className="shrink-0" />
          <div className="animate-fade-up">
            <h1 className="font-display text-2xl text-slate-900 dark:text-white">
              NGO &amp; Screening Camp Hub
            </h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Register camp attendees in bulk via CSV, run scans, and route findings to eye specialists.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap animate-fade-up gap-2">
          <Link href="/ngo/patients/import" className="btn-secondary">
            Bulk Import (CSV)
          </Link>
          <Link href="/ngo/patients/new" className="btn-primary">
            + New Patient
          </Link>
        </div>
      </div>

      <div className="animate-fade-up" style={{ animationDelay: "60ms" }}>
        <PatientTable basePath="/ngo/patients" />
      </div>

      <p className="text-xs text-slate-500">
        Open any patient record to attach a fundus screening and refer reports directly to a doctor.
      </p>
    </div>
  );
}
