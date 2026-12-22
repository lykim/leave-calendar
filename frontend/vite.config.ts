import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Hanya pengembangan: teruskan API ke mock Prism dengan cookie sesi sintetis,
// karena client web memakai same-origin. Tidak masuk ke build.
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      "/me": {
        target: "http://127.0.0.1:4010",
        headers: { cookie: "__Host-calendar=sintetis" },
      },
    },
  },
});
