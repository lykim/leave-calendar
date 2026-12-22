import { Icon } from "./Icon";
import { addMonths, monthTitle } from "./tanggal";

export function MonthNav({ month, onChange }: { month: string; onChange: (month: string) => void }) {
  const previous = addMonths(month, -1);
  const next = addMonths(month, 1);
  return (
    <header className="month-nav">
      <h1 id="month-title" aria-live="polite">
        {monthTitle(month)}
      </h1>
      <button type="button" aria-label={`Bulan sebelumnya, ${monthTitle(previous)}`} onClick={() => onChange(previous)}>
        <Icon name="previous" />
      </button>
      <button type="button" aria-label={`Bulan berikutnya, ${monthTitle(next)}`} onClick={() => onChange(next)}>
        <Icon name="next" />
      </button>
    </header>
  );
}
