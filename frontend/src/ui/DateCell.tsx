import type { KeyboardEvent, Ref } from "react";
import { describeCell } from "./selTanggal";
import type { Schedule } from "./tanggal";

type Props = {
  date: string;
  items: Schedule[];
  today: string;
  selected: string | null;
  active: boolean;
  cellRef: Ref<HTMLTableCellElement>;
  onClick: () => void;
  onKeyDown: (event: KeyboardEvent) => void;
};

/** Presentasi satu sel; perilaku fokus dan tombol dimiliki DateGrid. */
export function DateCell({ date, items, today, selected, active, cellRef, onClick, onKeyDown }: Props) {
  const { className, label } = describeCell(date, items, today, selected);
  return (
    <td
      ref={cellRef}
      role="gridcell"
      className={className}
      tabIndex={active ? 0 : -1}
      aria-label={label}
      aria-selected={date === selected}
      aria-current={date === today ? "date" : undefined}
      onClick={onClick}
      onKeyDown={onKeyDown}
    >
      <span className="date-number" aria-hidden="true">{Number(date.slice(8))}</span>
    </td>
  );
}
