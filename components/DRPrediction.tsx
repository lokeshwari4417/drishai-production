"use client";

import { useState } from "react";
import { preprocessImage } from "@/lib/image-preprocess";
import { runInference } from "@/lib/ai-inference";
import { stageByGrade } from "@/lib/dr-stages";

export default function DRPrediction() {
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleImageUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setError(null);
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setError("Unsupported file type. Please choose a JPG, PNG, or WebP fundus image.");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError("File exceeds 10MB limit.");
      return;
    }

    setLoading(true);
    try {
      const proc = await preprocessImage(file);
      const inference = await runInference(proc.canvas);
      const stage = stageByGrade(inference.grade);
      setResult(`${stage.label} (${Math.round(inference.confidence * 100)}% confidence)`);
    } catch {
      setError("Could not run AI screening on this image.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-4">
      <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handleImageUpload} />
      {loading && <p className="mt-2 text-sm text-slate-500">Analyzing...</p>}
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
      {result && <p className="mt-4 font-semibold">Predicted DR Grade: {result}</p>}
    </div>
  );
}
