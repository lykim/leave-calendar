import { useEffect, useRef } from "react";
import { Icon } from "./Icon";

type Retry = { onRetry: () => void; takeFocus: boolean };

const PROBLEMS = {
  denied: { title: "Akses ditolak", text: "Masuk kembali untuk melihat jadwal Anda." },
  offline: { title: "Koneksi terputus", text: "Jadwal tidak ditampilkan tanpa koneksi." },
  failed: { title: "Gagal memuat", text: "Jadwal tidak dapat ditampilkan saat ini." },
};

/** 06-A, 06-D, 06-E dan gagal memuat. Kosong dan libur resmi dirender bersama grid. */
export function CalendarState(
  props: { kind: "loading" } | { kind: "denied" } | ({ kind: "offline" | "failed" } & Retry),
) {
  if (props.kind === "loading") {
    return (
      <div className="state" role="status">
        <span className="spinner" aria-hidden="true" />
        <p>Memuat jadwal…</p>
      </div>
    );
  }
  const { title, text } = PROBLEMS[props.kind];
  return (
    <div className="state state-problem" role="alert">
      <Icon name={props.kind} />
      <h2>{title}</h2>
      <p>{text}</p>
      {props.kind !== "denied" && <RetryButton {...props} />}
    </div>
  );
}

function RetryButton({ onRetry, takeFocus }: Retry) {
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (takeFocus && document.activeElement === document.body) button.current?.focus();
  }, []);
  return (
    <button type="button" className="action" ref={button} onClick={onRetry}>
      Coba lagi
    </button>
  );
}
