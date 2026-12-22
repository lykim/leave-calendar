import { addDays, formatLong, scheduleOn, type Schedule } from "./tanggal";

/** Kelas dan label aksesibel satu sel tanggal. */
export function describeCell(date: string, items: Schedule[], today: string, selected: string | null) {
  const leave = Boolean(scheduleOn(date, items));
  const classes = [
    "date-cell",
    ...bandClasses(date, items, leave),
    date === today && "is-today",
    date === selected && "is-selected",
  ];
  const label = [formatLong(date), date === today && "hari ini", leave && "Libur resmi"];
  return { className: classes.filter(Boolean).join(" "), label: label.filter(Boolean).join(", ") };
}

/** Pita libur: ujung membulat hanya pada awal/akhir rentang yang sebenarnya. */
function bandClasses(date: string, items: Schedule[], leave: boolean) {
  if (!leave) return [];
  return [
    "is-leave",
    !scheduleOn(addDays(date, -1), items) && "is-start",
    !scheduleOn(addDays(date, 1), items) && "is-end",
  ];
}
