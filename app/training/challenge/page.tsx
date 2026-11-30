import { Suspense } from "react";
import ModuleBlindChallenge from "@/components/training/module-blind-challenge";

export default function TrainingChallengePage() {
  return (
    <Suspense fallback={<div className="py-12 text-center text-sm text-slate-500">Loading blind challenge…</div>}>
      <ModuleBlindChallenge />
    </Suspense>
  );
}
