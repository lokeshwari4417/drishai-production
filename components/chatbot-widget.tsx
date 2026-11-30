"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { X, Send, Sparkles, ShieldCheck, ChevronDown, ChevronUp, Volume2, Square } from "lucide-react";
import VoiceAssistant from "@/components/voice-assistant";
import { DoctorMascot } from "@/components/mascots/drishai-mascots";
import {
  type DoctorMascotState,
  emitDoctorMascotState,
} from "@/lib/doctor-mascot-state";

interface Message {
  role: "user" | "assistant";
  text: string;
}

const WELCOME_MESSAGE =
  "Hello! I'm Dr. AI, your friendly eye-health assistant. I can help you understand diabetic retinopathy, retinal screening, your prediction results and eye-care information. What would you like to know today?";

const SUGGESTED_QUESTIONS = [
  "What is Diabetic Retinopathy?",
  "What are the stages of Diabetic Retinopathy?",
  "What do my prediction results mean?",
  "What symptoms should I watch out for?",
  "How should I upload a good retinal image?",
  "How does DrishAI analyze retinal scans?",
  "When should I see an eye doctor?",
  "How can I prevent vision loss?",
  "What do confidence scores indicate?",
];

const STATE_STATUS_LABELS: Record<DoctorMascotState, string> = {
  idle: "Ready to help",
  greeting: "Saying hello!",
  listening: "Listening attentively...",
  thinking: "Thinking carefully...",
  talking: "Explaining guidance...",
  happy: "Glad I could help!",
};

export default function ChatbotWidget() {
  const [open, setOpen] = useState(false);
  const [showBubble, setShowBubble] = useState(true);
  const [showTopics, setShowTopics] = useState(true);
  const [messages, setMessages] = useState<Message[]>([
    { role: "assistant", text: WELCOME_MESSAGE },
  ]);
  const [input, setInput] = useState("");
  const [inputFocused, setInputFocused] = useState(false);
  const [sending, setSending] = useState(false);
  const [launcherHover, setLauncherHover] = useState(false);

  // Interactive mascot state drivers
  const [greetingActive, setGreetingActive] = useState(false);
  const [talkingActive, setTalkingActive] = useState(false);
  const [happyActive, setHappyActive] = useState(false);
  const [voiceListening, setVoiceListening] = useState(false);
  const [voiceSpeaking, setVoiceSpeaking] = useState(false);
  const [speakingMsgIdx, setSpeakingMsgIdx] = useState<number | null>(null);

  const scrollRef = useRef<HTMLDivElement>(null);
  const timersRef = useRef<number[]>([]);

  const clearScheduledStates = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  const triggerGreeting = useCallback(() => {
    clearScheduledStates();
    setTalkingActive(false);
    setHappyActive(false);
    setGreetingActive(true);
    const t1 = window.setTimeout(() => {
      setGreetingActive(false);
      setHappyActive(true);
      const t2 = window.setTimeout(() => setHappyActive(false), 1800);
      timersRef.current.push(t2);
    }, 2000);
    timersRef.current.push(t1);
  }, [clearScheduledStates]);

  const triggerTalkingThenHappy = useCallback(
    (textLength: number) => {
      clearScheduledStates();
      setGreetingActive(false);
      setHappyActive(false);
      setTalkingActive(true);
      const durationMs = Math.min(3400, Math.max(1800, textLength * 14));
      const t1 = window.setTimeout(() => {
        setTalkingActive(false);
        setHappyActive(true);
        const t2 = window.setTimeout(() => setHappyActive(false), 2200);
        timersRef.current.push(t2);
      }, durationMs);
      timersRef.current.push(t1);
    },
    [clearScheduledStates]
  );

  // Compute live mascot state from actual chatbot interaction state
  let mascotState: DoctorMascotState = "idle";
  if (sending) {
    mascotState = "thinking";
  } else if (voiceSpeaking || talkingActive) {
    mascotState = "talking";
  } else if (voiceListening || (open && (inputFocused || input.trim().length > 0))) {
    mascotState = "listening";
  } else if (greetingActive || (!open && launcherHover)) {
    mascotState = "greeting";
  } else if (happyActive) {
    mascotState = "happy";
  }

  useEffect(() => {
    emitDoctorMascotState(mascotState);
  }, [mascotState]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, sending, open]);

  useEffect(() => {
    const openHandler = () => {
      setOpen(true);
      setShowBubble(false);
      triggerGreeting();
    };
    window.addEventListener("drishai:open-chatbot", openHandler);
    return () => {
      window.removeEventListener("drishai:open-chatbot", openHandler);
      clearScheduledStates();
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [triggerGreeting, clearScheduledStates]);

  function toggleSpeakMessage(idx: number, text: string) {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    if (speakingMsgIdx === idx) {
      window.speechSynthesis.cancel();
      setVoiceSpeaking(false);
      setSpeakingMsgIdx(null);
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.onstart = () => {
      setVoiceSpeaking(true);
      setSpeakingMsgIdx(idx);
    };
    utterance.onend = () => {
      setVoiceSpeaking(false);
      setSpeakingMsgIdx(null);
      setHappyActive(true);
      window.setTimeout(() => setHappyActive(false), 1800);
    };
    utterance.onerror = () => {
      setVoiceSpeaking(false);
      setSpeakingMsgIdx(null);
    };
    window.speechSynthesis.speak(utterance);
  }

  async function send(text: string) {
    const clean = text.trim();
    if (!clean || sending) return;

    clearScheduledStates();
    setGreetingActive(false);
    setHappyActive(false);
    setTalkingActive(false);
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      setVoiceSpeaking(false);
      setSpeakingMsgIdx(null);
    }

    const history = messages.slice(-10).map((m) => ({ role: m.role, text: m.text }));
    setMessages((m) => [...m, { role: "user", text: clean }]);
    setInput("");
    setShowTopics(false);
    setSending(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: clean, history }),
      });
      const data = await res.json();
      const reply = data.reply ?? "I couldn't process that right now — please try asking again.";
      setMessages((m) => [...m, { role: "assistant", text: reply }]);
      triggerTalkingThenHappy(reply.length);
    } catch {
      const fallbackErr = "I'm having trouble connecting right now. Please try again in a moment.";
      setMessages((m) => [...m, { role: "assistant", text: fallbackErr }]);
      triggerTalkingThenHappy(fallbackErr.length);
    } finally {
      setSending(false);
    }
  }

  function handleOpenToggle() {
    setShowBubble(false);
    if (open) {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
        setVoiceSpeaking(false);
        setSpeakingMsgIdx(null);
      }
      setOpen(false);
      clearScheduledStates();
      setGreetingActive(false);
      setTalkingActive(false);
      setHappyActive(false);
    } else {
      setOpen(true);
      triggerGreeting();
    }
  }

  return (
    <div className="fixed bottom-4 right-4 sm:bottom-5 sm:right-5 z-50 flex flex-col items-end print:hidden">
      {open && (
        <div
          role="dialog"
          aria-label="Dr. AI Eye-Health Assistant"
          className="mb-3 flex h-[min(570px,calc(100vh-7rem))] w-[min(420px,calc(100vw-2rem))] origin-bottom-right animate-pop-in flex-col overflow-hidden rounded-3xl border border-sky-200/80 bg-white shadow-[0_24px_60px_-15px_rgba(15,23,42,0.25)] dark:border-slate-700 dark:bg-slate-900"
        >
          {/* Dr. AI Header with Live State Doctor Mascot */}
          <div className="flex items-center justify-between bg-gradient-to-r from-brand-700 via-brand-600 to-secondary-600 px-4 py-3 text-white">
            <div className="flex items-center gap-3 min-w-0">
              <div className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white shadow-sm">
                <DoctorMascot
                  size="xs"
                  state={mascotState}
                  syncWithChatbot={false}
                  showStateRing={true}
                />
                <span
                  className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-white bg-mint-500"
                  title={STATE_STATUS_LABELS[mascotState]}
                />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-sm font-bold tracking-tight">Dr. AI</span>
                  <span className="rounded-full bg-white/20 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider">
                    Assistant
                  </span>
                </div>
                <p className="truncate text-[11px] text-sky-100">
                  {STATE_STATUS_LABELS[mascotState]}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setShowTopics((t) => !t)}
                className="flex items-center gap-1 rounded-lg bg-white/15 px-2 py-1.5 text-[11px] font-medium text-white hover:bg-white/25 transition-colors"
                title="Toggle suggested questions"
              >
                <Sparkles size={12} />
                <span>Topics</span>
                {showTopics ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
              </button>
              <button
                type="button"
                onClick={handleOpenToggle}
                className="rounded-lg p-1.5 text-white/80 hover:bg-white/15 hover:text-white transition-colors"
                aria-label="Close Dr. AI chat"
              >
                <X size={18} />
              </button>
            </div>
          </div>

          {/* Educational Safety Notice */}
          <div className="flex items-center gap-2 border-b border-sky-100 bg-sky-50/70 px-4 py-2 text-[11px] text-slate-600 dark:border-slate-800 dark:bg-slate-800/70 dark:text-slate-300">
            <ShieldCheck size={14} className="shrink-0 text-secondary-600 dark:text-secondary-400" />
            <span>
              Educational eye-care guide only — not a substitute for an ophthalmologist diagnosis or prescription.
            </span>
          </div>

          {/* Conversation Body */}
          <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto bg-[#F8FBFF] p-4 dark:bg-slate-950/60">
            {messages.map((m, i) => {
              const isLastAssistant = m.role === "assistant" && i === messages.length - 1;
              const isSpeakingThis = speakingMsgIdx === i;

              return (
                <div
                  key={i}
                  className={`flex items-end gap-2 animate-fade-up ${
                    m.role === "user" ? "justify-end" : "justify-start"
                  }`}
                >
                  {m.role === "assistant" && (
                    <div className="hidden sm:flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-50 border border-brand-100">
                      <DoctorMascot
                        size="xs"
                        state={isLastAssistant ? mascotState : "idle"}
                        syncWithChatbot={false}
                        className="!h-8 !w-8"
                      />
                    </div>
                  )}
                  <div
                    className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed shadow-sm ${
                      m.role === "user"
                        ? "rounded-br-sm bg-brand-600 text-white"
                        : "rounded-bl-sm border border-slate-200/80 bg-white text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                    }`}
                  >
                    <p>{m.text}</p>
                    {m.role === "assistant" && (
                      <div className="mt-1.5 flex justify-end">
                        <button
                          type="button"
                          onClick={() => toggleSpeakMessage(i, m.text)}
                          className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-semibold text-slate-400 hover:bg-slate-100 hover:text-brand-600 transition-colors dark:hover:bg-slate-700"
                          title={isSpeakingThis ? "Stop speaking" : "Listen to Dr. AI"}
                        >
                          {isSpeakingThis ? <Square size={10} /> : <Volume2 size={11} />}
                          <span>{isSpeakingThis ? "Stop" : "Listen"}</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}

            {sending && (
              <div className="flex items-center gap-2 animate-fade-in">
                <div className="flex items-center gap-1.5 rounded-2xl rounded-bl-sm border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-500 shadow-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-brand-500" style={{ animationDelay: "0ms" }} />
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-brand-500" style={{ animationDelay: "150ms" }} />
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-brand-500" style={{ animationDelay: "300ms" }} />
                  <span className="ml-1">Dr. AI is thinking...</span>
                </div>
              </div>
            )}

            {/* Collapsible Suggested Question Chips */}
            {showTopics && (
              <div className="pt-1 animate-fade-up">
                <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Suggested questions
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {SUGGESTED_QUESTIONS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      disabled={sending}
                      onClick={() => send(q)}
                      className="rounded-full border border-brand-200/80 bg-white px-3 py-1.5 text-left text-xs font-medium text-brand-700 shadow-sm transition hover:-translate-y-0.5 hover:border-brand-400 hover:bg-brand-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-sky-300 dark:hover:bg-slate-700"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Voice + Input Footer */}
          <div className="border-t border-slate-200/80 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-2 flex items-center justify-between gap-2">
              <VoiceAssistant
                onCommand={(t) => send(t)}
                onListeningChange={setVoiceListening}
                onSpeakingChange={setVoiceSpeaking}
              />
              <button
                type="button"
                onClick={() => {
                  setMessages([{ role: "assistant", text: WELCOME_MESSAGE }]);
                  setShowTopics(true);
                  triggerGreeting();
                }}
                className="text-[11px] font-medium text-slate-400 hover:text-brand-600 transition-colors"
              >
                Reset chat
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                send(input);
              }}
              className="flex gap-2"
            >
              <input
                className="input-field flex-1 !py-2 text-sm"
                placeholder="Ask Dr. AI about DR or your results..."
                value={input}
                onFocus={() => setInputFocused(true)}
                onBlur={() => setInputFocused(false)}
                onChange={(e) => setInput(e.target.value)}
              />
              <button
                type="submit"
                disabled={sending || !input.trim()}
                className="btn-primary !px-3.5"
                aria-label="Send message to Dr. AI"
              >
                <Send size={16} />
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Floating Animated Doctor Mascot Launcher */}
      <div className="flex items-end gap-2.5">
        {!open && showBubble && (
          <div className="hidden sm:flex animate-fade-up items-center gap-2 rounded-2xl rounded-br-sm border border-brand-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 shadow-md dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100">
            <span>Need help? I&apos;m here!</span>
            <button
              type="button"
              onClick={() => setShowBubble(false)}
              className="text-slate-400 hover:text-slate-600"
              aria-label="Dismiss helper bubble"
            >
              <X size={12} />
            </button>
          </div>
        )}

        <button
          type="button"
          onClick={handleOpenToggle}
          onMouseEnter={() => setLauncherHover(true)}
          onMouseLeave={() => setLauncherHover(false)}
          className="group flex items-center gap-2.5 rounded-full border-2 border-white bg-gradient-to-r from-brand-600 to-secondary-600 py-1.5 pl-1.5 pr-4 text-white shadow-[0_10px_28px_-5px_rgba(29,78,216,0.45)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_14px_34px_-5px_rgba(29,78,216,0.55)] active:scale-95"
          aria-label={open ? "Close Dr. AI Assistant" : "Ask Dr. AI"}
        >
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-white shadow-inner transition-transform group-hover:scale-105">
            {open ? (
              <X size={20} className="text-brand-700" />
            ) : (
              <DoctorMascot
                size="xs"
                state={launcherHover ? "greeting" : mascotState}
                syncWithChatbot={false}
                className="!h-11 !w-11"
              />
            )}
          </div>
          <div className="text-left leading-tight">
            <span className="block text-xs font-bold tracking-tight">Ask Dr. AI</span>
            <span className="block text-[10px] text-sky-100">
              {open ? STATE_STATUS_LABELS[mascotState] : "Eye-health guide"}
            </span>
          </div>
        </button>
      </div>
    </div>
  );
}
