import { Suspense } from "react";
import ModuleImageAnalysis from "@/components/training/module-image-analysis";

export default function TrainingAnalysisPage() {
  return (
    <Suspense fallback={<div className="py-12 text-center text-sm text-slate-500">Loading diagnostic workspace…</div>}>
      <ModuleImageAnalysis />
    </Suspense>
  );
}
