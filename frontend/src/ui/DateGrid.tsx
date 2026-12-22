import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { DateCell } from "./DateCell";
import { keyAction } from "./navigasi";
import { WEEKDAYS, dayOfMonth, monthWeeks, type Schedule } from "./tanggal";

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
    setActive(date);
    cells.current.get(date)?.focus();
  }

  function onKeyDown(event: KeyboardEvent, date: string) {
    const action = keyAction(event.key, date, month);
    if (!action) return;
    if (action.type === "move") move(action.date);
    else if (action.type === "select") onSelect(date);
    else if (action.type === "month") onMonthKey(action.date);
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
              return (
                <DateCell
                  key={date}
                  date={date}
                  items={items}
                  today={today}
                  selected={selected}
                  active={date === active}
                  cellRef={(element) => {
                    if (element) cells.current.set(date, element);
                    else cells.current.delete(date);
                  }}
                  onClick={() => {
                    move(date);
                    onSelect(date);
                  }}
                  onKeyDown={(event) => onKeyDown(event, date)}
                />
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
