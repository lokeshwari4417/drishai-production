"use client";

import { useEffect, useState } from "react";

export type DoctorMascotState =
  | "idle"
  | "greeting"
  | "thinking"
  | "listening"
  | "happy"
  | "talking";

const STATE_EVENT = "drishai:doctor-mascot-state";
const OPEN_CHAT_EVENT = "drishai:open-chatbot";

let latestMascotState: DoctorMascotState = "idle";

export function emitDoctorMascotState(state: DoctorMascotState) {
  latestMascotState = state;
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent<DoctorMascotState>(STATE_EVENT, { detail: state }));
  }
}

export function openDrAiChatbot() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(OPEN_CHAT_EVENT));
  }
}

export function useSyncedDoctorMascotState(explicitState?: DoctorMascotState): DoctorMascotState {
  const [synced, setSynced] = useState<DoctorMascotState>(latestMascotState);

  useEffect(() => {
    if (explicitState) return;
    setSynced(latestMascotState);

    const handler = (event: Event) => {
      const custom = event as CustomEvent<DoctorMascotState>;
      if (custom.detail) setSynced(custom.detail);
    };

    window.addEventListener(STATE_EVENT, handler);
    return () => window.removeEventListener(STATE_EVENT, handler);
  }, [explicitState]);

  return explicitState ?? synced;
}
