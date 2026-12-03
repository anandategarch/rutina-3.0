import { execSync } from "node:child_process";
import { rmSync } from "node:fs";
import { test, expect, type Page } from "@playwright/test";
import { bootServer, waitForApi, type TestServer } from "./server-helper";

/**
 * JOURNEY — Statistik: angka agregat yang tampil di layar harus sesuai
 * dengan data sumber (payload /api/stats) — dihitung ulang dari API,
 * bukan dari implementasi layar.
 *
 * DB terisolasi: db/journey-stats.db.
 */
const ROOT = process.cwd();
const DB_PATH = `${ROOT}/db/journey-stats.db`;
const DB_URL = `file:${DB_PATH}`;
const PORT = 3214;

const GREETING = /Selamat (pagi|siang|sore|malam),/;

type StatsPayload = {
  xp: number;
  level: number;
  xpToNextLevel: number;
  streak: { current: number; best: number };
  achievements: Array<{ unlockedAt: string | null }>;
};

async function expectHomeRendered(page: Page) {
  await expect(page.getByText(GREETING).first()).toBeVisible({ timeout: 45_000 });
}

function navigate(page: Page, hash: string) {
  return page.evaluate((h) => {
    history.pushState(null, "", h);
    window.dispatchEvent(new PopStateEvent("popstate"));
  }, hash);
}

test.describe("Journey Statistik — agregat sesuai sumber", () => {
  let server: TestServer;
  let stats: StatsPayload;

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
    const res = await fetch(`${server.url}/api/stats`);
    stats = (await res.json()) as StatsPayload;
  });
  test.afterAll(async () => {
    await server?.stop();
  });

  test("layar Statistik tampil dan angka kunci sesuai payload API", async ({ page }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (e) => pageErrors.push(String(e)));

    await page.goto(server.url, { waitUntil: "domcontentloaded" });
    await expectHomeRendered(page);
    navigate(page, "#statistik");
    await expect(page.getByText("Pola & tren semua modulmu")).toBeVisible({ timeout: 45_000 });

    // Runtun berjalan: "{current} hari" — dari sumber.
    await expect(page.getByText(`${stats.streak.current} hari`, { exact: true }).first())
      .toBeVisible({ timeout: 20_000 });

    // XP menuju level berikutnya tampil sesuai payload (teks "N XP lagi ke Level L").
    const xpRe = new RegExp(`${stats.xpToNextLevel}\\s*XP\\s*lagi ke Level`);
    await expect(page.getByText(xpRe).first()).toBeVisible({ timeout: 20_000 });

    // Koleksi piala: "Koleksi Piala (X/Y)" sesuai achievements payload.
    const unlocked = stats.achievements.filter((a) => a.unlockedAt).length;
    const total = stats.achievements.length;
    await expect(
      page.getByText(`Koleksi Piala (${unlocked}/${total})`)
    ).toBeVisible({ timeout: 20_000 });

    expect(pageErrors).toEqual([]);
  });

  test("data tidak berubah antar kunjungan (idempoten GET, tanpa efek samping tampilan)", async ({ page }) => {
    const first = await (await fetch(`${server.url}/api/stats`)).json() as StatsPayload;
    await page.goto(server.url, { waitUntil: "domcontentloaded" });
    await expectHomeRendered(page);
    navigate(page, "#statistik");
    await expect(page.getByText("Pola & tren semua modulmu")).toBeVisible({ timeout: 45_000 });
    const second = await (await fetch(`${server.url}/api/stats`)).json() as StatsPayload;
    expect(second.xp).toBe(first.xp);
    expect(second.streak.current).toBe(first.streak.current);
    expect(second.streak.best).toBe(first.streak.best);
  });
});
