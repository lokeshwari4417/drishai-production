import { NextResponse } from "next/server";
import { z } from "zod";

/**
 * Chatbot Module
 * ---------------
 * Backed by the real Anthropic API (Claude) so it can hold an actual
 * conversation, not just match keywords. Falls back to a small rule-based
 * FAQ responder automatically if ANTHROPIC_API_KEY isn't set — so the app
 * still works before you finish setting up billing.
 *
 * SETUP: add ANTHROPIC_API_KEY=sk-ant-... to your .env file (server-side
 * only — never exposed to the browser) and restart `npm run dev`.
 */

const SYSTEM_PROMPT = `You are Dr. AI, the friendly interactive eye-health assistant inside DrishAI, an application for AI-powered diabetic retinopathy (DR) screening and retinal education.

Answer questions about eye health, diabetic retinopathy, screening steps, and DrishAI results clearly and warmly (2-5 concise sentences unless more detail is needed). Always maintain medical safety: remind users that DrishAI is an educational screening aid, not a real doctor or certified diagnostic device, and never prescribe medications or give a definitive clinical diagnosis.

## What DrishAI does
Users run screening directly on their own device with no login or account required. When they upload or capture a retinal fundus image, an EfficientNet TensorFlow.js AI model runs directly in their browser (without sending raw images to external grading servers) and produces a DR severity grade (0-4), probability distribution, confidence percentage, Grad-CAM visual attention heatmap, and follow-up guidance.

## DR severity scale (0-4)
- 0 = No DR: no retinopathy lesions detected; continue routine annual diabetic eye exams
- 1 = Mild NPDR: early microaneurysms may be present; monitor blood sugar and re-screen in 9-12 months
- 2 = Moderate NPDR: more microaneurysms or small hemorrhages/exudates; schedule an ophthalmologist exam within 3-6 months
- 3 = Severe NPDR: significant vascular changes; ophthalmologist evaluation strongly recommended within 2-4 weeks
- 4 = Proliferative DR: abnormal new vessel growth (neovascularization); urgent ophthalmologist care advised to prevent vision loss

## Available modules
- Retinal Scan / Screening Wizard: upload or capture a clear fundus photo for left or right eye, inspect preprocessing quality, run on-device AI analysis, review confidence and Grad-CAM heatmaps.
- Screening History & Reports: view past saved reports on-device or listen via Voice Read-Aloud.
- Clinical Training Lab (/training): practice lesion identification, severity grading, and human-vs-AI comparison on real fundus datasets.
- Clinical & NGO Workspaces (/doctor, /ngo, /admin): patient lists, severity-prioritized triage queues, and CSV camp imports.`;

const FAQ: { patterns: RegExp[]; answer: string }[] = [
  {
    patterns: [/what is diabetic retinopathy|define diabetic retinopathy|about diabetic retinopathy/i],
    answer:
      "Diabetic retinopathy is a diabetes-related eye condition caused by high blood sugar damaging the tiny blood vessels in the retina (the light-sensitive tissue at the back of the eye). Early screening helps detect subtle vessel changes before vision loss occurs. Note: Dr. AI offers educational info only — consult an eye specialist for personal care.",
  },
  {
    patterns: [/stages|severity|grade|0.*4|npdr|pdr/i],
    answer:
      "Diabetic retinopathy is graded on a 5-stage ICDR clinical scale: 0 = No DR, 1 = Mild NPDR (tiny microaneurysms), 2 = Moderate NPDR (hemorrhages/exudates), 3 = Severe NPDR (widespread vessel damage), and 4 = Proliferative DR (fragile new blood vessels requiring urgent ophthalmology care).",
  },
  {
    patterns: [/prediction.*mean|result.*mean|interpret|report.*mean/i],
    answer:
      "Your DrishAI result summarizes the AI-predicted DR stage (0–4), model confidence across the 5 classes, an optional Grad-CAM region focus map, and recommended follow-up timing. Treat any screening result as a supportive triage guide and confirm findings with a qualified eye doctor.",
  },
  {
    patterns: [/symptom|watch out|signs|blurry|floaters/i],
    answer:
      "Early diabetic retinopathy often has zero noticeable symptoms! As it progresses, warning signs can include blurry or fluctuating vision, dark spots or floating strings (floaters), faded colors, difficulty seeing at night, or sudden vision loss — seek prompt eye care if any appear.",
  },
  {
    patterns: [/good retinal image|upload.*image|quality|capture|take.*photo/i],
    answer:
      "For best screening accuracy, use a centered retinal fundus photograph taken with even illumination, sharp focus on the optic disc and macula, and minimal glare or motion blur. Crop borders cleanly and select whether the scan is the Left (OS) or Right (OD) eye.",
  },
  {
    patterns: [/analyze retinal|how does drishai|model work|grad-cam|efficientnet/i],
    answer:
      "DrishAI preprocesses your fundus photo to standard clinical dimensions and runs a trained deep-learning model (TensorFlow.js EfficientNet) directly inside your browser for privacy. It outputs class probabilities across stages 0–4 and can highlight image regions that most influenced its prediction.",
  },
  {
    patterns: [/when should i see|eye doctor|ophthalmologist|refer/i],
    answer:
      "Everyone living with diabetes should receive a dilated eye exam at least once a year, even with No DR results. See an ophthalmologist promptly if DrishAI flags Moderate, Severe, or Proliferative changes, or immediately if you notice sudden blurry vision, flashes, or new floaters.",
  },
  {
    patterns: [/prevent.*vision loss|protect.*eyes|reduce risk|control/i],
    answer:
      "You can significantly lower vision loss risk by keeping blood glucose (HbA1c), blood pressure, and cholesterol well managed, staying active, avoiding smoking, and never skipping routine retinal screenings — early detection makes treatments far more effective.",
  },
  {
    patterns: [/confidence score|confidence indicate|percentage/i],
    answer:
      "The confidence score shows how strongly the AI model favors its top DR stage compared with the other stages. High confidence reflects clearer visual alignment with training patterns, while lower confidence or borderline probabilities mean blurry imaging or mixed features — always verify clinically.",
  },
  {
    patterns: [/privacy|data|store|upload.*server/i],
    answer:
      "Image analysis runs locally in your browser via TensorFlow.js, so raw retinal photos do not leave your device just to run a prediction. Reports are only stored if you save them to a patient record.",
  },
  {
    patterns: [/hi|hello|hey/i],
    answer:
      "Hello! I'm Dr. AI. Feel free to tap any suggested question or ask me about diabetic retinopathy stages, preparing a retinal scan, or understanding your DrishAI screening summary.",
  },
];

function fallbackAnswer(message: string): string {
  const hit = FAQ.find((f) => f.patterns.some((p) => p.test(message)));
  if (hit) return hit.answer;
  return "I'm not sure about that yet — I can help with screening steps, DR severity stages, data privacy, or routing reports to a doctor. Could you rephrase your question around one of those?";
}

const bodySchema = z.object({
  message: z.string().trim().min(1, "Message cannot be empty").max(2000, "Message is too long"),
  history: z
    .array(z.object({ role: z.enum(["user", "assistant"]), text: z.string().max(4000) }))
    .max(20)
    .optional()
    .default([]),
});

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "message is required" },
      { status: 400 }
    );
  }

  const { message, history } = parsed.data;
  const apiKey = process.env.ANTHROPIC_API_KEY;

  // No key configured yet -> use the offline rule-based responder so the
  // app still works while you're setting up billing.
  if (!apiKey) {
    return NextResponse.json({ reply: fallbackAnswer(message), mode: "fallback" });
  }

  try {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: "claude-haiku-4-5-20251001",
        max_tokens: 400,
        system: SYSTEM_PROMPT,
        messages: [
          ...history.map((m) => ({ role: m.role, content: m.text })),
          { role: "user", content: message },
        ],
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      console.error("Anthropic API error:", res.status, errText);
      return NextResponse.json({ reply: fallbackAnswer(message), mode: "fallback-error" });
    }

    const data = await res.json();
    const reply = data.content
      ?.map((block: { type: string; text?: string }) => (block.type === "text" ? block.text : ""))
      .join("")
      .trim();

    return NextResponse.json({ reply: reply || fallbackAnswer(message), mode: "claude" });
  } catch (err) {
    console.error("Chat request failed:", err);
    return NextResponse.json({ reply: fallbackAnswer(message), mode: "fallback-error" });
  }
}
