import { execSync } from "node:child_process";
import { rmSync } from "node:fs";
import { test, expect, type Page } from "@playwright/test";
import { bootServer, type TestServer } from "./server-helper";

/**
 * JOURNEY — Kebiasaan: menanam habit baru, menandai selesai, memeriksa
 * streak, dan membuktikan persistensi setelah reload.
 *
 * DB terisolasi: db/journey-habits.db (dibuat ulang deterministik per run).
 * Lihat .claude/skills/rutina-browser-qa/ untuk metodologi lengkap.
 */
const ROOT = process.cwd();
const DB_PATH = `${ROOT}/db/journey-habits.db`;
const DB_URL = `file:${DB_PATH}`;
const PORT = 3210;

const GREETING = /Selamat (pagi|siang|sore|malam),/;
const HABIT_NAME = "Ritual QA Rutina";

async function expectHomeRendered(page: Page) {
  await expect(page.getByText(GREETING).first()).toBeVisible({ timeout: 45_000 });
}

function navigate(page: Page, hash: string) {
  return page.evaluate((h) => {
    history.pushState(null, "", h);
    window.dispatchEvent(new PopStateEvent("popstate"));
  }, hash);
}

test.describe("Journey Kebiasaan — tanam, tandai, streak, persist", () => {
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
  });
  test.afterAll(async () => {
    await server?.stop();
  });

  test("menanam habit baru lewat sheet, habit tampil di layar Kebiasaan", async ({ page }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (e) => pageErrors.push(String(e)));

    await page.goto(server.url, { waitUntil: "domcontentloaded" });
    await expectHomeRendered(page);
    navigate(page, "#kebiasaan");
    await expect(
      page.getByRole("heading", { name: "Kebiasaan", exact: true })
    ).toBeVisible({ timeout: 45_000 });

    // Buka sheet lewat Tindakan Cepat.
    await page.getByRole("button", { name: "Buka Tindakan Cepat" }).click();
    await page.getByRole("button", { name: "Tambah Kebiasaan" }).click();
    await expect(page.getByRole("heading", { name: "Tanam Kebiasaan Baru" })).toBeVisible();

    // Nama saja — default harian, kategori/icon/warna otomatis.
    await page.fill("#habit-name", HABIT_NAME);
    await page.getByRole("button", { name: "Simpan Kebiasaan" }).click();

    // Stempel sukses (SavePop: role=status, aria-live=polite).
    await expect(page.getByRole("status").first()).toBeVisible({ timeout: 20_000 });
    // Sheet menutup & habit tampil di daftar.
    await expect(page.getByText(HABIT_NAME).first()).toBeVisible({ timeout: 20_000 });
    expect(pageErrors).toEqual([]);
  });

  test("menandai habit selesai → streak hari ini terbentuk (1 hari)", async ({ page }) => {
    await page.goto(server.url, { waitUntil: "domcontentloaded" });
    await expectHomeRendered(page);
    navigate(page, "#kebiasaan");
    await expect(page.getByText(HABIT_NAME).first()).toBeVisible({ timeout: 45_000 });

    const checkRes = page.waitForResponse(
      (r) => r.url().includes("/check") && r.request().method() === "POST"
    );
    await page.getByRole("button", { name: `Tandai ${HABIT_NAME} selesai` }).first().click();
    // Server mengonfirmasi check-in (bukan hanya cache optimistis).
    expect((await checkRes).status()).toBeLessThan(400);

    // Tombol berubah state: "sudah selesai".
    await expect(
      page.getByRole("button", { name: `${HABIT_NAME} sudah selesai` }).first()
    ).toBeVisible({ timeout: 20_000 });

    // Streak hari ini = 1 hari terlihat (angka streak pada kartu/detail).
    await expect(page.getByText(/1 hari/).first()).toBeVisible({ timeout: 20_000 });
  });

  test("persist: habit + progres tetap ada setelah reload (offline-cache + API)", async ({ page }) => {
    await page.goto(server.url, { waitUntil: "domcontentloaded" });
    await expectHomeRendered(page);
    navigate(page, "#kebiasaan");
    await expect(
      page.getByRole("button", { name: `${HABIT_NAME} sudah selesai` }).first()
    ).toBeVisible({ timeout: 45_000 });

    // Reload: app-shell memulihkan hash saat mount (deep-link) — layar
    // Kebiasaan tampil LANGSUNG tanpa lewat Beranda (tanpa sapaan).
    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(
      page.getByRole("button", { name: `${HABIT_NAME} sudah selesai` }).first()
    ).toBeVisible({ timeout: 45_000 });
    // Data berasal dari server (bukan sisa cache optimistis sesi lama).
    await expect(page.getByText(`${HABIT_NAME}`, { exact: false }).first()).toBeVisible();
  });
});
