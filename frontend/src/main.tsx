import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { CalendarPage } from "./calendar/CalendarPage";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <CalendarPage />
  </StrictMode>,
);
