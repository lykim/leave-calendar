const PATHS = {
  previous: "M15 5l-7 7 7 7",
  next: "M9 5l7 7-7 7",
  leave: "M4 8h16v12H4zM9 8V4h6v4M4 13h16",
  denied: "M5 11h14v10H5zM8 11V7a4 4 0 018 0v4",
  failed: "M12 3l10 18H2zM12 10v5M12 18h.01",
  offline: "M3 3l18 18M8 12a6 6 0 016-1M5 8a11 11 0 015-3m4 0a11 11 0 015 3M12 18h.01",
};

export function Icon({ name }: { name: keyof typeof PATHS }) {
  return (
    <svg
      className="icon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d={PATHS[name]} />
    </svg>
  );
}
