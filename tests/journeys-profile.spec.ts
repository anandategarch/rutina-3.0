import { execSync } from "node:child_process";
import { readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, expect, type Page } from "@playwright/test";
import { bootServer, type TestServer } from "./server-helper";

/**
 * JOURNEY — Profil: pergantian tema tersimpan lintas reload, dan ekspor
 * cadangan JSON menghasilkan berkas valid.
 *
 * DB terisolasi: db/journey-profile.db.
 */
const ROOT = process.cwd();
const DB_PATH = `${ROOT}/db/journey-profile.db`;
const DB_URL = `file:${DB_PATH}`;
const PORT = 3215;

const GREETING = /Selamat (pagi|siang|sore|malam),/;

async function expectHomeRendered(page: Page) {
  await expect(page.getByText(GREETING).first()).toBeVisible({ timeout: 45_000 });
}

function navigate(page: Page, hash: string) {
  return page.evaluate((h) => {
    history.pushState(null, "", h);
    window.dispatchEvent(new PopStateEvent("popstate"));
  }, hash);
}

test.describe("Journey Profil — tema persist + ekspor cadangan", () => {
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

  test("ganti ke mode gelap → bertahan setelah reload → kembali ke terang", async ({ page }) => {
    await page.goto(server.url, { waitUntil: "domcontentloaded" });
    await expectHomeRendered(page);
    navigate(page, "#profil");
    await expect(page.getByText("Pengaturan & data pribadimu")).toBeVisible({ timeout: 45_000 });

    const isDark = () =>
      page.evaluate(() => document.documentElement.classList.contains("dark"));
    expect(await isDark()).toBe(false);

    // Toggle switch "Mode gelap" (next-themes, tersimpan di localStorage).
    await page.getByRole("switch", { name: "Mode gelap" }).click();
    await expect.poll(async () => isDark(), { timeout: 10_000 }).toBe(true);

    // Reload: preferensi bertahan. app-shell memulihkan hash saat mount
    // (layar Profil langsung tampil — tanpa sapaan Beranda).
    await page.reload({ waitUntil: "domcontentloaded" });
    await expect.poll(async () => isDark(), { timeout: 45_000 }).toBe(true);

    // Kembali ke terang — jangan meninggalkan state gelap pada DB test bersama.
    navigate(page, "#profil");
    await expect(page.getByText("Pengaturan & data pribadimu")).toBeVisible({ timeout: 45_000 });
    await page.getByRole("switch", { name: "Mode gelap" }).click();
    await expect.poll(async () => isDark(), { timeout: 10_000 }).toBe(false);
  });

  test("ekspor cadangan JSON → berkas valid dengan exportedAt", async ({ page }) => {
    await page.goto(server.url, { waitUntil: "domcontentloaded" });
    await expectHomeRendered(page);
    navigate(page, "#profil");
    await expect(page.getByText("Pengaturan & data pribadimu")).toBeVisible({ timeout: 45_000 });

    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: "Ekspor Cadangan JSON" }).click();
    const download = await downloadPromise;

    expect(download.suggestedFilename()).toBe("rutina-backup.json");
    const filePath = join(tmpdir(), `rutina-journey-export-${Date.now()}.json`);
    await download.saveAs(filePath);

    // Struktur cadangan: tanda Rutina + koleksi data utama.
    const raw = readFileSync(filePath, "utf8");
    const backup = JSON.parse(raw) as Record<string, unknown>;
    expect(typeof backup.exportedAt).toBe("string");
    expect(Array.isArray(backup.habits)).toBe(true);
    expect(Array.isArray(backup.transactions)).toBe(true);
    expect(Array.isArray(backup.journalEntries)).toBe(true);
    rmSync(filePath, { force: true });
  });
});
