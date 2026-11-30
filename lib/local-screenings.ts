export interface LocalSavedScreening {
  id: string;
  createdAt: string;
  eyeSide: "LEFT" | "RIGHT";
  grade: 0 | 1 | 2 | 3 | 4;
  stageKey: string;
  confidence: number;
  recommendation: string;
  imageDataUrl: string;
  modelVersion: string;
}

export interface LocalDetailedReport {
  id: string;
  screeningDate: string;
  drStage: string;
  confidenceScore: number;
  recommendation: string;
  patient: {
    name: string;
    age: number;
    gender: string;
    diabetesDuration: number | null;
    contactNumber: string | null;
  };
  images: { id: string; imagePath: string; eyeSide: string }[];
  analysis: {
    modelVersion: string;
    heatmapPath: string | null;
  };
}

const STORAGE_KEY = "drishai_local_screenings_v1";
const DETAILED_REPORTS_KEY = "drishai_local_detailed_reports_v1";

export function readLocalScreenings(): LocalSavedScreening[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveLocalScreening(item: LocalSavedScreening) {
  if (typeof window === "undefined") return;
  try {
    const current = readLocalScreenings();
    const next = [item, ...current.filter((x) => x.id !== item.id)].slice(0, 20);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota issues cleanly.
  }
}

export function saveLocalDetailedReport(report: LocalDetailedReport) {
  if (typeof window === "undefined") return;
  try {
    const raw = window.localStorage.getItem(DETAILED_REPORTS_KEY);
    const list: LocalDetailedReport[] = raw ? JSON.parse(raw) : [];
    const next = [report, ...(Array.isArray(list) ? list.filter((r) => r.id !== report.id) : [])].slice(0, 15);
    window.localStorage.setItem(DETAILED_REPORTS_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota issues cleanly.
  }
}

export function getLocalDetailedReport(id: string): LocalDetailedReport | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(DETAILED_REPORTS_KEY);
    if (!raw) return null;
    const list: LocalDetailedReport[] = JSON.parse(raw);
    return Array.isArray(list) ? list.find((r) => r.id === id) ?? null : null;
  } catch {
    return null;
  }
}
