import type { CompetitorInput, ComparisonResult } from "@/types/analysis";

// Audit history persisted in the browser's localStorage (best-effort only —
// quota errors and disabled storage are silently ignored).

const STORAGE_KEY = "jingp:audit-history";
const MAX_RECORDS = 20;

export interface HistoryRecord {
  id: string;
  savedAt: number;
  input: CompetitorInput;
  result: ComparisonResult;
}

export function loadHistory(): HistoryRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export function appendHistory(input: CompetitorInput, result: ComparisonResult) {
  try {
    const record: HistoryRecord = {
      id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
      savedAt: Date.now(),
      input,
      result,
    };
    const list = [record, ...loadHistory()].slice(0, MAX_RECORDS);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch {
    // storage unavailable or quota exceeded — skip archiving
  }
}
