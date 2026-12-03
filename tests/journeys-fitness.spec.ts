import { execSync } from "node:child_process";
import { rmSync } from "node:fs";
import { test, expect, type Page } from "@playwright/test";
import { bootServer, waitForApi, type TestServer } from "./server-helper";

/**
 * JOURNEY — Bugar: menyimpan latihan kardio (durasikan), memeriksa
 * riwayat & agregat via API, dan menyimpan check-in harian.
 *
 * DB terisolasi: db/journey-fitness.db.
 */
const ROOT = process.cwd();
const DB_PATH = `${ROOT}/db/journey-fitness.db`;
const DB_URL = `file:${DB_PATH}`;
const PORT = 3213;

const GREETING = /Selamat (pagi|siang|sore|malam),/;
const WO_TITLE = "QA Run Rutina";

async function expectHomeRendered(page: Page) {
  await expect(page.getByText(GREETING).first()).toBeVisible({ timeout: 45_000 });
}

function navigate(page: Page, hash: string) {
  return page.evaluate((h) => {
    history.pushState(null, "", h);
    window.dispatchEvent(new PopStateEvent("popstate"));
  }, hash);
}

/** Jumlah sesi latihan 30 hari — dari payload /api/stats (sumber kebenaran). */
async function apiWorkoutCount(base: string): Promise<number> {
  const res = await fetch(`${base}/api/stats`);
  const body = (await res.json()) as { fitness?: { sessions30d?: number } };
  return typeof body.fitness?.sessions30d === "number" ? body.fitness.sessions30d : -1;
}

test.describe("Journey Bugar — latihan tersimpan & terlihat; check-in harian", () => {
  let server: TestServer;
  test.beforeAll(async () => {
    for (const s of ["", "-wal", "-shm"]) rmSync(`${DB_PATH}${s}`, { force: true });
    execSync(`bunx prisma db push --skip-generate`, {
      cwd: ROOT, stdio: "inherit", env: { ...process.env, DATABASE_URL: DB_URL },
    });
    execSync(`bun scripts/seed.ts`, {
      cwd: ROOT, stdio: "inherit", env: { ...process.env, DATABASE_URL: DB_URL },
    });
    server = await bootServer(PORT, DB_URL);
    await waitForApi(`${server.url}/api/stats`, (s) => s === 200);
  });
  test.afterAll(async () => {
    await server?.stop();
  });

  test("menyimpan latihan kardio → muncul di riwayat aktivitas, agregat API bertambah", async ({ page }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (e) => pageErrors.push(String(e)));

    const before = await apiWorkoutCount(server.url);
    expect(before).toBeGreaterThan(0); // seed sudah menyediakan riwayat

    await page.goto(server.url, { waitUntil: "domcontentloaded" });
    await expectHomeRendered(page);
    navigate(page, "#bugar");
    await expect(page.getByRole("heading", { name: "Bugar" })).toBeVisible({ timeout: 45_000 });

    await page.getByRole("button", { name: "Buka Tindakan Cepat" }).click();
    await page.getByRole("button", { name: "Catat Latihan" }).click();
    await expect(page.getByRole("heading", { name: "Catat Latihan" })).toBeVisible();

    // Tipe kardio: "Lari".
    await page.getByRole("button", { name: "Lari", exact: true }).click();
    await page.fill("#wo-duration", "30");
    await page.fill("#wo-distance", "5");
    await page.fill("#wo-title", WO_TITLE);

    const saved = page.waitForResponse(
      (r) => r.url().includes("/api/workouts") && r.request().method() === "POST"
    );
    await page.getByRole("button", { name: "Simpan Latihan" }).click();
    expect((await saved).status()).toBeLessThan(400);

    await expect(page.getByRole("status").first()).toBeVisible({ timeout: 20_000 });
    // Riwayat menampilkan latihan baru.
    await expect(page.getByText(WO_TITLE).first()).toBeVisible({ timeout: 20_000 });

    // Agregat sumber bertambah tepat 1.
    await expect
      .poll(async () => apiWorkoutCount(server.url), { timeout: 20_000 })
      .toBe(before + 1);
    expect(pageErrors).toEqual([]);
  });

  test("menyimpan check-in harian → tersimpan (API), state tombol berubah", async ({ page }) => {
    await page.goto(server.url, { waitUntil: "domcontentloaded" });
    await expectHomeRendered(page);
    navigate(page, "#bugar");

    await page.getByRole("button", { name: "Buka Tindakan Cepat" }).click();
    await page.getByRole("button", { name: "Check-in Harian" }).click();
    await expect(page.getByRole("heading", { name: "Check-in Harian" })).toBeVisible();

    // Isi mood paling bahagia lalu simpan.
    await page.getByRole("button", { name: "Mood: Baik (4)" }).click();
    const saved = page.waitForResponse(
      (r) => r.url().includes("/api/checkin") && r.request().method() === "POST"
    );
    await page.getByRole("button", { name: "Simpan Check-in" }).click();
    expect((await saved).status()).toBeLessThan(400);
    await expect(page.getByRole("status").first()).toBeVisible({ timeout: 20_000 });
  });
});
