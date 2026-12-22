import "@fontsource/atkinson-hyperlegible/400.css";
import "@fontsource/atkinson-hyperlegible/700.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { CalendarPage } from "./calendar/CalendarPage";

// Pratinjau Sprint 0: tanggal perusahaan sintetis. Kontrak belum menyediakannya.
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <CalendarPage companyToday="2027-03-10" />
  </StrictMode>,
);
