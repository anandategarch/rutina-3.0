import { defineConfig } from "@playwright/test";

/**
 * Konfigurasi test startup Rutina 3.0.
 *
 * Suite ini mereproduksi insiden produksi 2026-11-29 ("Ada kendala memuat
 * data" + infinite loading) dalam 5 skenario database + skenario kegagalan
 * jaringan/API, lalu membuktikan perbaikannya: beranda harus SELALU mencapai
 * kondisi akhir yang jelas (konten / state error) — tidak pernah loading
 * tanpa akhir.
 *
 * workers=1: tiap skenario men-boot server Next sendiri dengan DATABASE_URL
 * berbeda — server dev berat; berurutan menjaga mesin CI tetap ringan dan
 * port tidak beradu.
 */
export default defineConfig({
  testDir: "./tests",
  globalSetup: "./tests/global-setup.ts",
  timeout: 90_000,
  expect: { timeout: 20_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  outputDir: "./tests/.artifacts",
  use: {
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    actionTimeout: 20_000,
    navigationTimeout: 60_000,
  },
});
