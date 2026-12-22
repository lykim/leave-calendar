// Dijalankan oleh smoke.mjs, yang menyiapkan lingkungan dan variabel CALENDAR_SMOKE_*.
import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "tests",
  workers: 1, // satu basis data, dan 07-C mematikannya
  retries: 0,
  forbidOnly: true,
  timeout: 90_000,
  expect: { timeout: 15_000 },
  outputDir: process.env.CALENDAR_SMOKE_RESULTS,
  reporter: [["list"], ["json", { outputFile: process.env.CALENDAR_SMOKE_REPORT }]],
  // Trace dimatikan karena memuat cookie sesi.
  use: { connectOptions: { wsEndpoint: process.env.CALENDAR_SMOKE_WS }, trace: "off" },
});
