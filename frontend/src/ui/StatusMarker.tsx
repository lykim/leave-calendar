import { Icon } from "./Icon";

/** Label status (ikon + teks); juga menjadi legenda pita pada grid. */
export function StatusMarker() {
  return (
    <p className="status-marker">
      <span className="status-swatch" aria-hidden="true" />
      <Icon name="leave" />
      <span>Libur resmi</span>
    </p>
  );
}
