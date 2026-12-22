import { Icon } from "./Icon";

/** 06-A, 06-D dan 06-E. Kosong dan libur resmi dirender bersama grid. */
export function CalendarState(
  props: { kind: "loading" } | { kind: "denied" } | { kind: "offline"; onRetry: () => void },
) {
  if (props.kind === "loading") {
    return (
      <div className="state" role="status">
        <span className="spinner" aria-hidden="true" />
        <p>Memuat jadwal…</p>
      </div>
    );
  }
  const denied = props.kind === "denied";
  return (
    <div className="state state-problem" role="alert">
      <Icon name={props.kind === "denied" ? "denied" : "offline"} />
      <h2>{denied ? "Akses ditolak" : "Koneksi terputus"}</h2>
      <p>{denied ? "Masuk kembali untuk melihat jadwal Anda." : "Jadwal tidak ditampilkan tanpa koneksi."}</p>
      {props.kind === "offline" && (
        <button type="button" className="action" onClick={props.onRetry}>
          Coba lagi
        </button>
      )}
    </div>
  );
}
