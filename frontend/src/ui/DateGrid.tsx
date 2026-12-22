import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import {
  WEEKDAYS,
  addDays,
  dayOfMonth,
  daysInMonth,
  formatLong,
  monthWeeks,
  scheduleOn,
  shiftMonth,
  weekday,
  type Schedule,
} from "./tanggal";

type Props = {
  month: string;
  items: Schedule[];
  today: string;
  selected: string | null;
  /** Tanggal yang difokuskan sekali saat grid muncul (sesudah Page Up/Down atau coba lagi). */
  focusOnMount: string | null;
  onFocused: () => void;
  onSelect: (date: string) => void;
  onMonthKey: (date: string) => void;
};

export function DateGrid({ month, items, today, selected, focusOnMount, onFocused, onSelect, onMonthKey }: Props) {
  const first = dayOfMonth(month, 1);
  const last = dayOfMonth(month, daysInMonth(month));
  const [active, setActive] = useState(
    () => focusOnMount ?? selected ?? (today.startsWith(month) ? today : first),
  );
  const cells = useRef(new Map<string, HTMLTableCellElement>());

  // Hanya saat mount, dan tidak merebut fokus yang sudah dipindah pengguna.
  useEffect(() => {
    if (!focusOnMount) return;
    if (document.activeElement === document.body) cells.current.get(focusOnMount)?.focus();
    onFocused();
  }, []);

  function move(date: string) {
    const target = date < first ? first : date > last ? last : date;
    setActive(target);
    cells.current.get(target)?.focus();
  }

  function onKeyDown(event: KeyboardEvent, date: string) {
    const column = weekday(date);
    const steps: Record<string, number> = {
      ArrowLeft: -1,
      ArrowRight: 1,
      ArrowUp: -7,
      ArrowDown: 7,
      Home: -column,
      End: 6 - column,
    };
    if (event.key in steps) {
      const target = addDays(date, steps[event.key]);
      // Panah berhenti di tepi bulan; Home/End dipotong ke tepi bulan.
      const crossesMonth = !target.startsWith(month) && event.key.startsWith("Arrow");
      if (!crossesMonth) move(target);
    } else if (event.key === "Enter" || event.key === " ") {
      onSelect(date);
    } else if (event.key === "PageUp" || event.key === "PageDown") {
      onMonthKey(shiftMonth(date, event.key === "PageUp" ? -1 : 1));
    } else {
      return;
    }
    event.preventDefault();
  }

  return (
    <table className="date-grid" role="grid" aria-labelledby="month-title">
      <thead>
        <tr>
          {WEEKDAYS.map((name) => (
            <th key={name} scope="col" abbr={name} aria-label={name}>
              {name.slice(0, 3)}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {monthWeeks(month).map((week, row) => (
          <tr key={row}>
            {week.map((date, column) => {
              if (!date) return <td key={column} className="date-blank" />;
              const leave = Boolean(scheduleOn(date, items));
              const classes = [
                "date-cell",
                leave && "is-leave",
                leave && !scheduleOn(addDays(date, -1), items) && "is-start",
                leave && !scheduleOn(addDays(date, 1), items) && "is-end",
                date === today && "is-today",
                date === selected && "is-selected",
              ];
              const label = [formatLong(date), date === today && "hari ini", leave && "Libur resmi"];
              return (
                <td
                  key={date}
                  ref={(element) => {
                    if (element) cells.current.set(date, element);
                    else cells.current.delete(date);
                  }}
                  role="gridcell"
                  className={classes.filter(Boolean).join(" ")}
                  tabIndex={date === active ? 0 : -1}
                  aria-label={label.filter(Boolean).join(", ")}
                  aria-selected={date === selected}
                  aria-current={date === today ? "date" : undefined}
                  onClick={() => {
                    move(date);
                    onSelect(date);
                  }}
                  onKeyDown={(event) => onKeyDown(event, date)}
                >
                  <span className="date-number" aria-hidden="true">{Number(date.slice(8))}</span>
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
