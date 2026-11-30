import TrainingShell from "@/components/training/training-shell";

export const metadata = {
  title: "DrishAI | Clinical Training Lab",
  description:
    "AI-powered diabetic retinopathy diagnostic training simulator for ophthalmology students and clinicians.",
};

export default function TrainingLayout({ children }: { children: React.ReactNode }) {
  return <TrainingShell>{children}</TrainingShell>;
}
