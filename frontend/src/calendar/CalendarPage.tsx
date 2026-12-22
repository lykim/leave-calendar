import { useCallback, useEffect, useRef, useState } from "react";
import { createWebClient, type PersonalMonth, type PersonalSchedule } from "../api/client";
import { CalendarState } from "../ui/CalendarState";
import { DateGrid } from "../ui/DateGrid";
import { DayDetail } from "../ui/DayDetail";
import { MonthNav } from "../ui/MonthNav";
import { StatusMarker } from "../ui/StatusMarker";
import { addDays, dayOfMonth, daysInMonth, monthTitle } from "../ui/tanggal";
import "../ui/tokens.css";
import "../ui/kalender.css";

type Load =
  | { kind: "loading" }
  | { kind: "denied" }
  | { kind: "offline" }
  | { kind: "failed" }
  | { kind: "ready"; items: PersonalSchedule[] };

// Bentuk benar saja tidak cukup: 2027-13-99 harus ditolak.
const isDate = (value: unknown) =>
  typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) && addDays(value, 0) === value;

// Tipe statis tidak memeriksa isi respons saat berjalan (ADR-005).
function isMonth(data: unknown, month: string): data is PersonalMonth {
  const value = data as PersonalMonth | undefined;
  return (
    value?.month === month &&
    Array.isArray(value.items) &&
    value.items.every((item) => isDate(item?.startDate) && isDate(item?.endDate))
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
  // Tanggal yang masih harus difokuskan; habis dipakai saat grid muncul.
  const [pendingFocus, setPendingFocus] = useState<string | null>(null);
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
      else next = { kind: "failed" };
    } catch (error) {
      // SyntaxError: server menjawab, tetapi isinya bukan JSON. Selain itu: jaringan.
      next = { kind: (error as Error).name === "SyntaxError" ? "failed" : "offline" };
    }
    if (id !== latest.current) return;
    if (next.kind === "denied") {
      setSelected(null);
      setPendingFocus(null);
    }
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
    setPendingFocus(focus);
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

  function retry() {
    const fallback = selected ?? (companyToday.startsWith(month) ? companyToday : dayOfMonth(month, 1));
    setPendingFocus((pending) => pending ?? fallback);
    void request();
  }

  const inMonth = (item: PersonalSchedule) =>
    item.startDate <= dayOfMonth(month, daysInMonth(month)) && item.endDate >= dayOfMonth(month, 1);

  return (
    <main className="calendar">
      <MonthNav month={month} onChange={changeMonth} />
      {load.kind === "loading" && <CalendarState kind="loading" />}
      {(load.kind === "offline" || load.kind === "failed") && (
        <CalendarState
          kind={load.kind}
          onRetry={retry}
          takeFocus={pendingFocus !== null}
        />
      )}
      {load.kind === "ready" && (
        <>
          <DateGrid
            month={month}
            items={load.items}
            today={companyToday}
            selected={selected}
            focusOnMount={pendingFocus}
            onFocused={() => setPendingFocus(null)}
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
