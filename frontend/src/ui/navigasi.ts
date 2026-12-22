import { addDays, dayOfMonth, daysInMonth, shiftMonth, weekday } from "./tanggal";

export type KeyAction =
  | { type: "move"; date: string }
  | { type: "stay" }
  | { type: "select" }
  | { type: "month"; date: string };

/** Arti tombol pada sel `date` di grid bulan `month`; null = tombol bukan milik grid. */
export function keyAction(key: string, date: string, month: string): KeyAction | null {
  if (key === "Enter" || key === " ") return { type: "select" };
  if (key === "PageUp" || key === "PageDown") {
    return { type: "month", date: shiftMonth(date, key === "PageUp" ? -1 : 1) };
  }
  return stepAction(key, date, month);
}

function stepAction(key: string, date: string, month: string): KeyAction | null {
  const column = weekday(date);
  const steps: Record<string, number> = {
    ArrowLeft: -1,
    ArrowRight: 1,
    ArrowUp: -7,
    ArrowDown: 7,
    Home: -column,
    End: 6 - column,
  };
  if (!(key in steps)) return null;
  const target = addDays(date, steps[key]);
  // Panah berhenti di tepi bulan; Home/End dipotong ke tepi bulan.
  if (!target.startsWith(month) && key.startsWith("Arrow")) return { type: "stay" };
  return { type: "move", date: clampToMonth(target, month) };
}

function clampToMonth(date: string, month: string) {
  const first = dayOfMonth(month, 1);
  const last = dayOfMonth(month, daysInMonth(month));
  if (date < first) return first;
  return date > last ? last : date;
}
