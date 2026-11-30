"use client";

import React, { useId, useState } from "react";
import {
  type DoctorMascotState,
  openDrAiChatbot,
  useSyncedDoctorMascotState,
} from "@/lib/doctor-mascot-state";

export type { DoctorMascotState };

type MascotSize = "xs" | "sm" | "md" | "lg" | "xl" | "2xl";

const SIZE_MAP: Record<MascotSize, string> = {
  xs: "w-10 h-10",
  sm: "w-12 h-12 sm:w-14 sm:h-14",
  md: "w-16 h-16 sm:w-20 sm:h-20",
  lg: "w-24 h-24 sm:w-28 sm:h-28",
  xl: "w-28 h-28 sm:w-36 sm:h-36",
  "2xl": "w-32 h-32 sm:w-44 sm:h-44",
};

interface MascotProps {
  size?: MascotSize;
  className?: string;
}

export interface DoctorMascotProps extends MascotProps {
  /** Explicit animation state; if omitted and syncWithChatbot=true, mirrors live Dr. AI state. */
  state?: DoctorMascotState;
  /** Sync automatically with live Dr. AI chatbot states (default true). */
  syncWithChatbot?: boolean;
  /** Backward-compatible convenience flags when explicit state isn't set. */
  waving?: boolean;
  thinking?: boolean;
  /** Makes the mascot an accessible clickable button opening Dr. AI chatbot. */
  interactive?: boolean;
  onClick?: () => void;
  title?: string;
  showStateRing?: boolean;
}

/**
 * 3D-Style Interactive Doctor Mascot ("Dr. AI")
 * Original vector healthcare companion wearing a 3D-shaded white medical coat,
 * teal scrubs, stethoscope, and ophthalmoscope head-mirror emblem.
 * Supports 6 interactive states: idle, greeting, thinking, listening, happy, talking.
 */
export function DoctorMascot({
  size = "lg",
  state,
  syncWithChatbot = true,
  waving,
  thinking,
  interactive = false,
  onClick,
  className = "",
  title = "Chat with Dr. AI",
  showStateRing = false,
}: DoctorMascotProps) {
  const rawId = useId();
  const uid = rawId.replace(/:/g, "");
  const [hovered, setHovered] = useState(false);

  const syncedState = useSyncedDoctorMascotState(
    syncWithChatbot ? state : state ?? "idle"
  );

  // Derive active animation state with sensible fallback precedence
  let resolvedState: DoctorMascotState;
  if (state) {
    resolvedState = state;
  } else if (syncWithChatbot && syncedState !== "idle") {
    resolvedState = syncedState;
  } else if (thinking) {
    resolvedState = "thinking";
  } else if (hovered && interactive) {
    resolvedState = "greeting";
  } else if (waving) {
    resolvedState = "greeting";
  } else {
    resolvedState = "idle";
  }

  const isGreeting = resolvedState === "greeting";
  const isThinking = resolvedState === "thinking";
  const isListening = resolvedState === "listening";
  const isHappy = resolvedState === "happy";
  const isTalking = resolvedState === "talking";

  const bodyMotionClass = isHappy
    ? "animate-happy-bounce"
    : "animate-float-slow";

  const headMotionClass = isThinking
    ? "animate-head-think"
    : isListening
    ? "animate-listen-lean"
    : "";

  const stateRingColor =
    isListening
      ? "ring-2 ring-secondary-400/70"
      : isThinking
      ? "ring-2 ring-indigo-400/70"
      : isTalking
      ? "ring-2 ring-brand-400/70"
      : isHappy
      ? "ring-2 ring-mint-400/70"
      : "";

  const svg = (
    <svg
      viewBox="0 0 160 160"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label={`Dr. AI doctor mascot (${resolvedState})`}
      className={`${SIZE_MAP[size]} select-none transition-transform duration-300 ${
        interactive ? "group-hover:scale-[1.04] group-active:scale-[0.97]" : ""
      } ${showStateRing ? `rounded-full ${stateRingColor}` : ""} ${className}`}
    >
      <defs>
        {/* Soft studio halo gradient */}
        <radialGradient id={`${uid}-halo`} cx="45%" cy="35%" r="65%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="55%" stopColor="#DBEAFE" />
          <stop offset="100%" stopColor="#BFDBFE" stopOpacity="0.65" />
        </radialGradient>

        {/* 3D soft skin gradient with warm top-left highlight */}
        <radialGradient id={`${uid}-skin`} cx="38%" cy="32%" r="72%">
          <stop offset="0%" stopColor="#FFF0E3" />
          <stop offset="58%" stopColor="#FCD9BE" />
          <stop offset="100%" stopColor="#E9B28B" />
        </radialGradient>

        {/* 3D sculpted white coat gradient */}
        <linearGradient id={`${uid}-coat`} x1="36" y1="88" x2="124" y2="144" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="55%" stopColor="#F8FAFC" />
          <stop offset="100%" stopColor="#DCE6F2" />
        </linearGradient>

        {/* Teal medical scrubs gradient */}
        <linearGradient id={`${uid}-scrubs`} x1="65" y1="92" x2="95" y2="132" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#2DD4BF" />
          <stop offset="55%" stopColor="#0D9488" />
          <stop offset="100%" stopColor="#115E59" />
        </linearGradient>

        {/* Hair 3D sheen gradient */}
        <linearGradient id={`${uid}-hair`} x1="50" y1="22" x2="110" y2="60" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#334155" />
          <stop offset="50%" stopColor="#1E293B" />
          <stop offset="100%" stopColor="#0F172A" />
        </linearGradient>

        {/* Glossy stethoscope tubing */}
        <linearGradient id={`${uid}-tube`} x1="52" y1="90" x2="108" y2="134" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#3B82F6" />
          <stop offset="60%" stopColor="#1D4ED8" />
          <stop offset="100%" stopColor="#1E3A8A" />
        </linearGradient>

        {/* Brushed metal diaphragm / mirror reflector */}
        <radialGradient id={`${uid}-metal`} cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#F8FAFC" />
          <stop offset="48%" stopColor="#BAE6FD" />
          <stop offset="100%" stopColor="#38BDF8" />
        </radialGradient>

        {/* Subtle 3D drop shadow under character */}
        <filter id={`${uid}-softShadow`} x="-15%" y="-15%" width="130%" height="130%">
          <feDropShadow dx="0" dy="4" stdDeviation="3" floodColor="#1E3A8A" floodOpacity="0.14" />
        </filter>
      </defs>

      {/* Circular pastel backdrop */}
      <circle cx="80" cy="80" r="68" fill={`url(#${uid}-halo)`} />
      <circle
        cx="80"
        cy="80"
        r="64"
        stroke="#FFFFFF"
        strokeOpacity="0.85"
        strokeWidth="2"
      />

      {/* Ambient ground floor shadow */}
      <ellipse
        cx="80"
        cy="141"
        rx="34"
        ry="5.5"
        fill="#1E3A8A"
        className="animate-shadow-breathe"
        style={{ transformBox: "fill-box", transformOrigin: "center" }}
      />

      {/* Character group with smooth floating / happy bounce */}
      <g
        className={bodyMotionClass}
        filter={`url(#${uid}-softShadow)`}
        style={{ transformBox: "fill-box", transformOrigin: "center" }}
      >
        {/* 3D White Lab Coat Torso */}
        <path
          d="M40 132C40 106.5 56 93 80 93C104 93 120 106.5 120 132V138C120 140.2 118.2 142 116 142H44C41.8 142 40 140.2 40 138V132Z"
          fill={`url(#${uid}-coat)`}
          stroke="#CBD5E1"
          strokeWidth="2"
        />

        {/* Teal inner scrub V-neck */}
        <path d="M64 94L80 121L96 94H64Z" fill={`url(#${uid}-scrubs)`} />
        {/* Scrubs inner rim depth */}
        <path d="M67 95L80 116L93 95" stroke="#5EEAD4" strokeOpacity="0.45" strokeWidth="1.3" strokeLinecap="round" />

        {/* 3D Sculpted Coat Lapels */}
        <path d="M64 94L74 123L55 113L64 94Z" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.5" strokeLinejoin="round" />
        <path d="M96 94L86 123L105 113L96 94Z" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.5" strokeLinejoin="round" />

        {/* Subtle center coat seam & pearlescent button */}
        <line x1="80" y1="122" x2="80" y2="142" stroke="#E2E8F0" strokeWidth="1.5" />
        <circle cx="80" cy="129" r="2.2" fill="#94A3B8" />
        <circle cx="80" cy="138" r="2.2" fill="#94A3B8" />

        {/* Medical Pocket Badge with Blue Cross */}
        <rect x="92" y="114" width="17" height="12" rx="3" fill="#EFF6FF" stroke="#93C5FD" strokeWidth="1.4" />
        <path d="M98 120H103M100.5 117.5V122.5" stroke="#2563EB" strokeWidth="1.8" strokeLinecap="round" />
        <rect x="93" y="114" width="15" height="2.2" rx="1" fill="#2563EB" fillOpacity="0.7" />

        {/* 3D Stethoscope Draped Around Neck */}
        <path
          d="M59 92C53 108 60 123 76 123"
          stroke={`url(#${uid}-tube)`}
          strokeWidth="4.2"
          strokeLinecap="round"
        />
        <path
          d="M101 92C106 105 103 114 96 118"
          stroke={`url(#${uid}-tube)`}
          strokeWidth="4.2"
          strokeLinecap="round"
        />
        {/* Specular highlight on left stethoscope tube */}
        <path d="M58.5 96C55.5 106 58 116 67 120" stroke="#93C5FD" strokeOpacity="0.65" strokeWidth="1.2" strokeLinecap="round" />
        {/* Stethoscope chestpiece bell */}
        <circle cx="77" cy="123" r="6.5" fill="#1E40AF" stroke="#FFFFFF" strokeWidth="2" />
        <circle cx="77" cy="123" r="3.4" fill={`url(#${uid}-metal)`} />
        {/* Right stethoscope diaphragm */}
        <circle cx="95" cy="118.5" r="3" fill="#0F172A" />

        {/* Right arm resting naturally */}
        <path
          d="M117 110C125 115 127 125 122 132C119 135 114 134 112 130C110 125 112 119 111 114"
          fill={`url(#${uid}-coat)`}
          stroke="#CBD5E1"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <circle cx="117" cy="131" r="5" fill={`url(#${uid}-skin)`} stroke="#E2B089" strokeWidth="1.5" />

        {/* Left arm: Adapts cleanly to greeting / thinking / resting states */}
        {isGreeting ? (
          <g
            className="animate-wave-arm"
            style={{ transformBox: "fill-box", transformOrigin: "44px 114px" }}
          >
            {/* Raised coat sleeve */}
            <path
              d="M44 114C34 112 24 102 25 91"
              stroke="#FFFFFF"
              strokeWidth="10"
              strokeLinecap="round"
            />
            <path
              d="M44 114C34 112 24 102 25 91"
              stroke="#CBD5E1"
              strokeWidth="1.5"
              strokeLinecap="round"
              fill="none"
            />
            {/* Friendly waving hand */}
            <circle cx="24" cy="87" r="6.5" fill={`url(#${uid}-skin)`} stroke="#E2B089" strokeWidth="1.6" />
            <path d="M21 82L19 77M25 81V75.5M28.5 83L31 78.5" stroke="#E2B089" strokeWidth="2.4" strokeLinecap="round" />
            {/* Wave accent arcs */}
            <path d="M13 84C11.5 80 12.5 75.5 16 73" stroke="#38BDF8" strokeWidth="1.8" strokeLinecap="round" />
          </g>
        ) : isThinking ? (
          <g>
            {/* Left arm bent up supporting chin thoughtfully */}
            <path
              d="M44 116C34 116 33 103 44 97C51 93 59 90 65 89"
              stroke="#FFFFFF"
              strokeWidth="9"
              strokeLinecap="round"
            />
            <circle cx="67" cy="88" r="5.5" fill={`url(#${uid}-skin)`} stroke="#E2B089" strokeWidth="1.5" />
          </g>
        ) : (
          <g>
            {/* Relaxed resting left arm */}
            <path
              d="M43 110C35 115 33 125 38 132C41 135 46 134 48 130C50 125 48 119 49 114"
              fill={`url(#${uid}-coat)`}
              stroke="#CBD5E1"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            <circle cx="43" cy="131" r="5" fill={`url(#${uid}-skin)`} stroke="#E2B089" strokeWidth="1.5" />
          </g>
        )}

        {/* Head Group with Thinking Tilt / Listening Lean */}
        <g
          className={headMotionClass}
          style={{ transformBox: "fill-box", transformOrigin: "80px 85px" }}
        >
          {/* Neck + Soft Chin Shadow */}
          <rect x="71" y="83" width="18" height="14" rx="7" fill="#EBB48D" />
          <path d="M71 86C74 90 86 90 89 86" stroke="#C78A62" strokeOpacity="0.45" strokeWidth="2.5" />

          {/* Ears */}
          <circle cx="47" cy="64" r="6.5" fill={`url(#${uid}-skin)`} stroke="#E2B089" strokeWidth="1.8" />
          <circle cx="113" cy="64" r="6.5" fill={`url(#${uid}-skin)`} stroke="#E2B089" strokeWidth="1.8" />
          <path d="M46 62C45 64 46 66 47.5 66" stroke="#D3976F" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M114 62C115 64 114 66 112.5 66" stroke="#D3976F" strokeWidth="1.5" strokeLinecap="round" />

          {/* Rounded 3D Head Silhouette */}
          <rect
            x="48"
            y="32"
            width="64"
            height="58"
            rx="28"
            fill={`url(#${uid}-skin)`}
            stroke="#E2B089"
            strokeWidth="2"
          />

          {/* Subtle forehead specular sheen for 3D gloss feel */}
          <ellipse cx="66" cy="48" rx="9" ry="3.5" fill="#FFFFFF" fillOpacity="0.35" />

          {/* Hair crown */}
          <path
            d="M48 53C48 34.5 61.5 23 80 23C98.5 23 112 34.5 112 53C105.5 43.5 94 39 80 39C66 39 54.5 43.5 48 53Z"
            fill={`url(#${uid}-hair)`}
          />
          {/* Subtle hair shine highlight */}
          <path
            d="M61 31C68 27 79 26.5 89 28.5"
            stroke="#64748B"
            strokeOpacity="0.55"
            strokeWidth="2.4"
            strokeLinecap="round"
          />

          {/* Ophthalmoscope Headband & 3D Glass Mirror Badge */}
          <rect x="48" y="37" width="64" height="6" rx="3" fill="#1D4ED8" />
          <circle cx="80" cy="40" r="8.5" fill="#FFFFFF" stroke="#1E40AF" strokeWidth="2.4" />
          <circle cx="80" cy="40" r="5.5" fill={`url(#${uid}-metal)`} />
          <circle cx="78" cy="38" r="1.6" fill="#FFFFFF" />

          {/* Warm Rosy Cheeks */}
          <ellipse
            cx="60"
            cy="70"
            rx={isHappy ? "6" : "4.8"}
            ry={isHappy ? "3.4" : "2.8"}
            fill="#FB7185"
            fillOpacity={isHappy ? "0.45" : "0.32"}
          />
          <ellipse
            cx="100"
            cy="70"
            rx={isHappy ? "6" : "4.8"}
            ry={isHappy ? "3.4" : "2.8"}
            fill="#FB7185"
            fillOpacity={isHappy ? "0.45" : "0.32"}
          />

          {/* Eyebrows (expressive per state) */}
          {isThinking ? (
            <>
              <path d="M59 53C62 50.5 67 51 70 53" stroke="#1E293B" strokeWidth="2.2" strokeLinecap="round" />
              <path d="M90 50.5C94 48.5 98 49 101 51.5" stroke="#1E293B" strokeWidth="2.2" strokeLinecap="round" />
            </>
          ) : isListening ? (
            <>
              <path d="M59 50.5C63 48.5 67 48.5 71 50.5" stroke="#1E293B" strokeWidth="2.2" strokeLinecap="round" />
              <path d="M89 50.5C93 48.5 97 48.5 101 50.5" stroke="#1E293B" strokeWidth="2.2" strokeLinecap="round" />
            </>
          ) : (
            <>
              <path d="M60 52C63.5 50.5 67 50.5 70 52" stroke="#1E293B" strokeWidth="2" strokeLinecap="round" />
              <path d="M90 52C93 50.5 96.5 50.5 100 52" stroke="#1E293B" strokeWidth="2" strokeLinecap="round" />
            </>
          )}

          {/* Expressive Eyes */}
          {isHappy ? (
            <g>
              {/* Joyful curved happy eyes */}
              <path d="M60 62C62.5 57.5 68.5 57.5 71 62" stroke="#0F172A" strokeWidth="3" strokeLinecap="round" />
              <path d="M89 62C91.5 57.5 97.5 57.5 100 62" stroke="#0F172A" strokeWidth="3" strokeLinecap="round" />
            </g>
          ) : (
            <g className="animate-blink-eye" style={{ transformBox: "fill-box", transformOrigin: "center" }}>
              {/* Eye irises */}
              <circle cx="65.5" cy="61" r="4.8" fill="#0F172A" />
              <circle cx="94.5" cy="61" r="4.8" fill="#0F172A" />
              {/* Slight thoughtful glance */}
              <circle cx={isThinking ? 67.2 : 66.8} cy={isThinking ? 58.6 : 59.3} r="1.7" fill="#FFFFFF" />
              <circle cx={isThinking ? 96.2 : 95.8} cy={isThinking ? 58.6 : 59.3} r="1.7" fill="#FFFFFF" />
              <circle cx="64" cy="63" r="0.8" fill="#FFFFFF" fillOpacity="0.6" />
              <circle cx="93" cy="63" r="0.8" fill="#FFFFFF" fillOpacity="0.6" />
            </g>
          )}

          {/* Clinical Teal Glasses Frame */}
          <rect
            x="56.5"
            y="53.5"
            width="18"
            height="14.5"
            rx="5.5"
            fill="#FFFFFF"
            fillOpacity="0.14"
            stroke="#0D9488"
            strokeWidth="2"
          />
          <rect
            x="85.5"
            y="53.5"
            width="18"
            height="14.5"
            rx="5.5"
            fill="#FFFFFF"
            fillOpacity="0.14"
            stroke="#0D9488"
            strokeWidth="2"
          />
          <line x1="74.5" y1="60.5" x2="85.5" y2="60.5" stroke="#0D9488" strokeWidth="2" />

          {/* Tiny cute nose */}
          <path d="M79 66.5C80.5 68 81 68 82 66.5" stroke="#D3976F" strokeWidth="1.6" strokeLinecap="round" />

          {/* Expressive Mouth across all 6 States */}
          {isTalking ? (
            <g className="animate-mouth-talk" style={{ transformBox: "fill-box", transformOrigin: "80px 76px" }}>
              <ellipse cx="80" cy="76.5" rx="6" ry="4.4" fill="#9A3412" />
              <path d="M76 74.5H84" stroke="#FFFFFF" strokeWidth="1.6" strokeLinecap="round" />
              <ellipse cx="80" cy="78.8" rx="3.4" ry="1.6" fill="#FB7185" />
            </g>
          ) : isHappy ? (
            <g>
              <path d="M71 73.5C73 80.5 87 80.5 89 73.5Z" fill="#9A3412" stroke="#9A3412" strokeWidth="1.5" strokeLinejoin="round" />
              <path d="M73.5 74.5H86.5" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" />
            </g>
          ) : isThinking ? (
            <path d="M75 76.5C77.5 75.5 81.5 76.5 85 75.5" stroke="#9A3412" strokeWidth="2.3" strokeLinecap="round" />
          ) : isListening ? (
            <path d="M74 75.5C77 77.5 83 77.5 86 75.5" stroke="#9A3412" strokeWidth="2.2" strokeLinecap="round" />
          ) : (
            /* Idle & Greeting friendly smile */
            <path
              d="M72 74.5C75.5 79 84.5 79 88 74.5"
              stroke="#9A3412"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
          )}
        </g>

        {/* State Ambient Visual Accents (Vectors only, zero emojis) */}
        {isThinking && (
          <g className="animate-bob-gentle" style={{ transformBox: "fill-box", transformOrigin: "center" }}>
            <circle cx="118" cy="40" r="3.2" fill="#93C5FD" />
            <circle cx="126" cy="30" r="4.5" fill="#60A5FA" />
            <circle cx="137" cy="21" r="6" fill="#DBEAFE" stroke="#3B82F6" strokeWidth="1.5" />
          </g>
        )}

        {isListening && (
          <g className="animate-sound-ripple" style={{ transformBox: "fill-box", transformOrigin: "120px 64px" }}>
            <path d="M122 57C126 60 126 68 122 71" stroke="#14B8A6" strokeWidth="2.4" strokeLinecap="round" />
            <path d="M128 53C134 58.5 134 69.5 128 75" stroke="#2DD4BF" strokeWidth="2.2" strokeLinecap="round" />
          </g>
        )}

        {isTalking && (
          <g className="animate-sound-ripple" style={{ transformBox: "fill-box", transformOrigin: "118px 75px" }}>
            <line x1="119" y1="71" x2="119" y2="79" stroke="#2563EB" strokeWidth="2.4" strokeLinecap="round" />
            <line x1="124" y1="68" x2="124" y2="82" stroke="#0D9488" strokeWidth="2.4" strokeLinecap="round" />
            <line x1="129" y1="72" x2="129" y2="78" stroke="#38BDF8" strokeWidth="2.4" strokeLinecap="round" />
          </g>
        )}

        {isHappy && (
          <g className="animate-pulse-soft" style={{ transformBox: "fill-box", transformOrigin: "center" }}>
            {/* Four-point clinical sparkle stars */}
            <path d="M127 32L129 37L134 39L129 41L127 46L125 41L120 39L125 37Z" fill="#10B981" />
            <path d="M31 36L32.5 39.5L36 41L32.5 42.5L31 46L29.5 42.5L26 41L29.5 39.5Z" fill="#38BDF8" />
          </g>
        )}
      </g>
    </svg>
  );

  if (interactive || onClick) {
    return (
      <button
        type="button"
        onClick={() => (onClick ? onClick() : openDrAiChatbot())}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        onFocus={() => setHovered(true)}
        onBlur={() => setHovered(false)}
        title={title}
        aria-label={title}
        className="group relative inline-flex shrink-0 cursor-pointer items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
      >
        {svg}
      </button>
    );
  }

  return svg;
}

/**
 * Eye Health Mascot
 * Expressive retinal-friendly eye companion with blinking iris and calming healthcare tones.
 */
export function EyeMascot({
  size = "md",
  mood = "curious",
  className = "",
}: MascotProps & { mood?: "curious" | "healthy" | "scanning" | "alert" }) {
  const irisColor =
    mood === "healthy"
      ? "#10B981"
      : mood === "alert"
      ? "#D97706"
      : mood === "scanning"
      ? "#0D9488"
      : "#2563EB";

  return (
    <svg
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="DrishAI Eye Health Companion"
      className={`${SIZE_MAP[size]} select-none ${className}`}
    >
      <circle cx="60" cy="60" r="52" fill="#EFF6FF" />

      <g className="animate-bob-gentle" style={{ transformBox: "fill-box", transformOrigin: "center" }}>
        {/* Almond eye body */}
        <path
          d="M16 60C26 36 42 28 60 28C78 28 94 36 104 60C94 84 78 92 60 92C42 92 26 84 16 60Z"
          fill="#FFFFFF"
          stroke="#1D4ED8"
          strokeWidth="3"
        />

        {/* Animated iris + pupil */}
        <g className="animate-blink-eye" style={{ transformBox: "fill-box", transformOrigin: "center" }}>
          <circle cx="60" cy="58" r="20" fill={irisColor} fillOpacity="0.18" stroke={irisColor} strokeWidth="2.5" />
          <circle cx="60" cy="58" r="12" fill={irisColor} />
          <circle cx="60" cy="58" r="5.5" fill="#0F172A" />
          <circle cx="64.5" cy="53.5" r="3" fill="#FFFFFF" />
          <circle cx="55" cy="62" r="1.4" fill="#FFFFFF" fillOpacity="0.85" />
        </g>

        {/* Small smile below iris */}
        <path
          d="M52 81C55.5 84.5 64.5 84.5 68 81"
          stroke="#1E40AF"
          strokeWidth="2.2"
          strokeLinecap="round"
        />

        {/* Status badge */}
        <circle cx="95" cy="29" r="11" fill="#FFFFFF" stroke="#DBEAFE" strokeWidth="2" />
        {mood === "healthy" ? (
          <path d="M90 29L93.5 32.5L100 25.5" stroke="#10B981" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        ) : mood === "alert" ? (
          <path d="M95 24V30M95 33.5V34" stroke="#D97706" strokeWidth="2.5" strokeLinecap="round" />
        ) : (
          <circle cx="95" cy="29" r="4" fill="#14B8A6" className="animate-pulse-soft" />
        )}
      </g>
    </svg>
  );
}

/**
 * AI Assistant Robot Mascot
 * Compact, warm medical screening AI companion with floating movement and LED eyes.
 */
export function AiRobotMascot({
  size = "md",
  thinking = false,
  className = "",
}: MascotProps & { thinking?: boolean }) {
  return (
    <svg
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="DrishAI Neural Screening Assistant"
      className={`${SIZE_MAP[size]} select-none ${className}`}
    >
      <circle cx="60" cy="62" r="50" fill="#F0FDFA" />

      <g className="animate-float-slow" style={{ transformBox: "fill-box", transformOrigin: "center" }}>
        <line x1="60" y1="26" x2="60" y2="16" stroke="#1D4ED8" strokeWidth="3" strokeLinecap="round" />
        <circle
          cx="60"
          cy="14"
          r="5"
          fill={thinking ? "#10B981" : "#38BDF8"}
          className="animate-pulse-soft"
        />

        <rect x="20" y="45" width="9" height="20" rx="4.5" fill="#1E40AF" />
        <rect x="91" y="45" width="9" height="20" rx="4.5" fill="#1E40AF" />

        <rect x="27" y="26" width="66" height="52" rx="20" fill="#FFFFFF" stroke="#2563EB" strokeWidth="2.8" />
        <rect x="35" y="36" width="50" height="28" rx="11" fill="#0F172A" />

        <g className="animate-blink-eye" style={{ transformBox: "fill-box", transformOrigin: "center" }}>
          <rect x="44" y="45" width="9" height="10" rx="4.5" fill="#2DD4BF" />
          <rect x="67" y="45" width="9" height="10" rx="4.5" fill="#2DD4BF" />
        </g>

        <path
          d={thinking ? "M53 70H67" : "M52 68C55 71.5 65 71.5 68 68"}
          stroke="#0D9488"
          strokeWidth="2.3"
          strokeLinecap="round"
        />

        <rect x="38" y="81" width="44" height="24" rx="10" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="2.2" />
        <rect x="52" y="87" width="16" height="12" rx="4" fill="#EFF6FF" />
        <path d="M57 93H63M60 90V96" stroke="#2563EB" strokeWidth="2.2" strokeLinecap="round" />
      </g>
    </svg>
  );
}

/**
 * Care Support Companion Mascot
 * Supportive guide character holding a screening checklist — great for education and empty states.
 */
export function CareCompanionMascot({ size = "md", className = "" }: MascotProps) {
  return (
    <svg
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="DrishAI Care Guide Companion"
      className={`${SIZE_MAP[size]} select-none ${className}`}
    >
      <circle cx="60" cy="60" r="52" fill="#ECFDF5" fillOpacity="0.85" />
      <g className="animate-bob-gentle" style={{ transformBox: "fill-box", transformOrigin: "center" }}>
        <path d="M32 106C32 88 44 78 60 78C76 78 88 88 88 106H32Z" fill="#0D9488" />
        <circle cx="60" cy="49" r="22" fill="#FDE2C8" stroke="#E5B993" strokeWidth="2" />
        <path
          d="M39 46C40 31 50 24 60 24C70 24 80 31 81 46C74 39 67 37 60 37C53 37 46 39 39 46Z"
          fill="#1E3A8A"
        />
        <g className="animate-blink-eye" style={{ transformBox: "fill-box", transformOrigin: "center" }}>
          <circle cx="52" cy="50" r="3" fill="#0F172A" />
          <circle cx="68" cy="50" r="3" fill="#0F172A" />
          <circle cx="53" cy="49" r="1" fill="#FFFFFF" />
          <circle cx="69" cy="49" r="1" fill="#FFFFFF" />
        </g>
        <path d="M54 58C56.5 61 63.5 61 66 58" stroke="#9A3412" strokeWidth="2" strokeLinecap="round" />

        <rect x="74" y="68" width="22" height="28" rx="4" fill="#FFFFFF" stroke="#2563EB" strokeWidth="2" />
        <rect x="80" y="65" width="10" height="5" rx="2" fill="#1D4ED8" />
        <circle cx="85" cy="79" r="4.5" fill="#CCFBF1" stroke="#0D9488" strokeWidth="1.5" />
        <line x1="79" y1="89" x2="91" y2="89" stroke="#94A3B8" strokeWidth="2" strokeLinecap="round" />
      </g>
    </svg>
  );
}
