// Tanggal kalender perusahaan sebagai string "YYYY-MM-DD" (bulan: "YYYY-MM").
// Semua hitungan memakai UTC murni agar zona waktu perangkat tidak menggeser tanggal.

export type Schedule = { scheduleId: string; startDate: string; endDate: string };

const MONTHS = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];
export const WEEKDAYS = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"];

const utc = (date: string) => {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
};
const iso = (date: Date) => date.toISOString().slice(0, 10);

/** 0 = Senin. */
export const weekday = (date: string) => (utc(date).getUTCDay() + 6) % 7;

export function addDays(date: string, days: number) {
  const value = utc(date);
  value.setUTCDate(value.getUTCDate() + days);
  return iso(value);
}

export function addMonths(month: string, count: number) {
  const value = utc(`${month}-01`);
  value.setUTCMonth(value.getUTCMonth() + count);
  return iso(value).slice(0, 7);
}

export const daysInMonth = (month: string) => Number(addDays(`${addMonths(month, 1)}-01`, -1).slice(8));

export const dayOfMonth = (month: string, day: number) => `${month}-${String(day).padStart(2, "0")}`;

/** Tanggal yang sama di bulan lain, atau tanggal terakhirnya. */
export function shiftMonth(date: string, count: number) {
  const month = addMonths(date.slice(0, 7), count);
  return dayOfMonth(month, Math.min(Number(date.slice(8)), daysInMonth(month)));
}

/** Baris Senin–Minggu; null untuk sel di luar bulan. */
export function monthWeeks(month: string): (string | null)[][] {
  const cells: (string | null)[] = Array(weekday(`${month}-01`)).fill(null);
  for (let day = 1; day <= daysInMonth(month); day++) cells.push(dayOfMonth(month, day));
  while (cells.length % 7) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));
}

export const monthTitle = (month: string) => `${MONTHS[Number(month.slice(5)) - 1]} ${month.slice(0, 4)}`;

export const formatDate = (date: string) => `${Number(date.slice(8))} ${monthTitle(date.slice(0, 7))}`;

export const formatLong = (date: string) => `${WEEKDAYS[weekday(date)]}, ${formatDate(date)}`;

export const scheduleOn = (date: string, items: Schedule[]) =>
  items.find((item) => item.startDate <= date && date <= item.endDate);

/** Hari pertama sesudah libur, mengikuti jadwal yang langsung menyambung. */
export function returnDate(schedule: Schedule, items: Schedule[]) {
  let day = addDays(schedule.endDate, 1);
  for (let next = scheduleOn(day, items); next; next = scheduleOn(day, items)) {
    day = addDays(next.endDate, 1);
  }
  return day;
}
