import { useCallback, useEffect, useRef, useState } from "react";
import { createWebClient, type PersonalMonth, type PersonalSchedule } from "../api/client";
import { CalendarState } from "../ui/CalendarState";
import { DateGrid } from "../ui/DateGrid";
import { DayDetail } from "../ui/DayDetail";
import { MonthNav } from "../ui/MonthNav";
import { StatusMarker } from "../ui/StatusMarker";
import { dayOfMonth, daysInMonth, monthTitle } from "../ui/tanggal";
import "../ui/tokens.css";
import "../ui/kalender.css";

type Load =
  | { kind: "loading" }
  | { kind: "denied" }
  | { kind: "offline" }
  | { kind: "ready"; items: PersonalSchedule[] };

const DATE = /^\d{4}-\d{2}-\d{2}$/;

// Tipe statis tidak memeriksa isi respons saat berjalan (ADR-005).
function isMonth(data: unknown, month: string): data is PersonalMonth {
  const value = data as PersonalMonth | undefined;
  return (
    value?.month === month &&
    Array.isArray(value.items) &&
    value.items.every((item) => DATE.test(item?.startDate) && DATE.test(item?.endDate))
  );
}

const defaultClient = createWebClient();

type Props = {
  client?: ReturnType<typeof createWebClient>;
  /** Tanggal kalender perusahaan hari ini; bukan jam perangkat. */
  companyToday: string;
};

export function CalendarPage({ client = defaultClient, companyToday }: Props) {
  const [month, setMonth] = useState(companyToday.slice(0, 7));
  const [selected, setSelected] = useState<string | null>(companyToday);
  const [load, setLoad] = useState<Load>({ kind: "loading" });
  const [focusDate, setFocusDate] = useState<string | null>(null);
  const latest = useRef(0);

  // Jadwal lama selalu dibuang sebelum meminta lagi; jawaban usang diabaikan.
  const request = useCallback(async () => {
    const id = ++latest.current;
    setLoad({ kind: "loading" });
    let next: Load;
    try {
      const { data, response } = await client.GET("/me/calendar/official", {
        params: { query: { month } },
        cache: "no-store",
      });
      if (response.status === 401 || response.status === 403) next = { kind: "denied" };
      else if (response.status === 200 && isMonth(data, month)) next = { kind: "ready", items: data.items };
      else next = { kind: "offline" };
    } catch {
      next = { kind: "offline" };
    }
    if (id !== latest.current) return;
    if (next.kind === "denied") setSelected(null);
    setLoad(next);
  }, [client, month]);

  useEffect(() => {
    void request();
  }, [request]);

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible") void request();
    };
    const onOffline = () => {
      latest.current++;
      setLoad({ kind: "offline" });
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("offline", onOffline);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("offline", onOffline);
    };
  }, [request]);

  function changeMonth(next: string, focus: string | null = null) {
    const todayInMonth = companyToday.startsWith(next) ? companyToday : null;
    setMonth(next);
    setSelected(todayInMonth);
    setFocusDate(focus);
    setLoad({ kind: "loading" });
  }

  // 06-D: tidak menyisakan apa pun dari tampilan sebelumnya.
  if (load.kind === "denied") {
    return (
      <main className="calendar">
        <CalendarState kind="denied" />
      </main>
    );
  }

  const inMonth = (item: PersonalSchedule) =>
    item.startDate <= dayOfMonth(month, daysInMonth(month)) && item.endDate >= dayOfMonth(month, 1);

  return (
    <main className="calendar">
      <MonthNav month={month} onChange={changeMonth} />
      {load.kind === "loading" && <CalendarState kind="loading" />}
      {load.kind === "offline" && <CalendarState kind="offline" onRetry={() => void request()} />}
      {load.kind === "ready" && (
        <>
          <DateGrid
            month={month}
            items={load.items}
            today={companyToday}
            selected={selected}
            focusOnMount={focusDate}
            onSelect={setSelected}
            onMonthKey={(date) => changeMonth(date.slice(0, 7), date)}
          />
          {load.items.some(inMonth) ? (
            <div className="legend">
              <StatusMarker />
            </div>
          ) : (
            <p className="empty-note" role="status">
              Tidak ada libur resmi pada {monthTitle(month)}.
            </p>
          )}
          <DayDetail date={selected} items={load.items} today={companyToday} />
        </>
      )}
    </main>
  );
}
