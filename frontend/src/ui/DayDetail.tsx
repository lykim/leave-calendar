import { StatusMarker } from "./StatusMarker";
import { formatDate, formatLong, returnDate, scheduleOn, type Schedule } from "./tanggal";

export function DayDetail({ date, items, today }: { date: string | null; items: Schedule[]; today: string }) {
  const schedule = date ? scheduleOn(date, items) : undefined;
  return (
    <section className="day-detail" aria-labelledby="detail-title" aria-live="polite">
      <h2 id="detail-title">
        {date ? `${formatLong(date)}${date === today ? " · Hari ini" : ""}` : "Rincian tanggal"}
      </h2>
      {!date && <p>Pilih tanggal untuk melihat rincian.</p>}
      {date && !schedule && <p>Tidak ada libur resmi pada tanggal ini.</p>}
      {schedule && (
        <>
          <StatusMarker />
          <p>
            {formatDate(schedule.startDate)} sampai {formatDate(schedule.endDate)} (termasuk kedua tanggal)
          </p>
          <p>Kembali bekerja: {formatLong(returnDate(schedule, items))}</p>
        </>
      )}
    </section>
  );
}
