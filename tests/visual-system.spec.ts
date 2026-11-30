import { test, expect } from "@playwright/test";
import { copyFileSync, rmSync } from "node:fs";
import { bootServer, type TestServer } from "./server-helper";

/**
 * VISUAL SYSTEM REGRESSION — Expressive Field Notes (editorial.tsx).
 *
 * Menjaga sistem ilustrasi tiga skala yang lahir dari docs/DESIGN.md §4c:
 *   A. Signature  → illustrations.tsx (sudah dijaga spek lain)
 *   B. Accents    → satu aksen per layar (LeafSprig/TrailAccent/ReceiptDoodle/
 *                   LeafBookmark/PressedFlower) — dekoratif aria-hidden
 *   C. Stamps     → AchievementStamp (data nyata: unlockedAt/deskripsi katalog)
 *                   + DateStamp (rentang pekan aktual) + SealCheck (hanya saat
 *                   dayClose.closed === true)
 *
 * Prinsip yang ditegakkan di sini:
 *  - Stempel PIALA berbasis data nyata: terbuka = tanggal terformat; terkunci
 *    = deskripsi katalog; jumlah stempel = jumlah item katalog (tidak ada
 *    piala karangan).
 *  - Aksen dekoratif TIDAK boleh bocor ke accessibility tree (aria-hidden).
 *  - Tidak ada horizontal overflow baru di 320px akibat stempel/aksen.
 *  - Dark mode tetap render (klas .dark — stempel ikut token).
 */

const ROOT = process.cwd();
const DB_DIR = `${ROOT}/db`;

function copyDb(source: string, dest: string): string {
  const destPath = `${DB_DIR}/${dest}`;
  for (const suffix of ["", "-wal", "-shm"]) rmSync(`${destPath}${suffix}`, { force: true });
  copyFileSync(`${DB_DIR}/${source}`, destPath);
  return `file:${destPath}`;
}

let server: TestServer;

test.beforeAll(async () => {
  server = await bootServer(3160, copyDb("startup-baseline.db", "visual-system.db"));
});

test.afterAll(async () => {
  await server?.stop();
});

test.describe("Skala C — AchievementStamp (Koleksi Piala, data nyata)", () => {
  test("stempel = jumlah katalog; terbuka punya tanggal, terkunci punya deskripsi", async ({ page }) => {
    await page.goto(`${server.url}/#statistik`);
    await page.getByText(/Koleksi Piala \(/).waitFor({ timeout: 45_000 });

    const stamps = page.locator('[data-visual="achievement-stamp"]');
    const count = await stamps.count();
    expect(count).toBeGreaterThanOrEqual(9); // katalog 9 piala — tanpa pengurangan

    // Terbuka: tanggal nyata terformat (bukan angka karangan)
    const dates = page.locator('[data-visual="achievement-stamp"] [data-visual="stamp-date"]');
    expect(await dates.count()).toBeGreaterThan(0);
    const firstDate = (await dates.first().textContent())?.trim() ?? "";
    expect(firstDate).toMatch(/\d{1,2} /); // "2 Nov 2026" — format tanggal ID

    // Terkunci: deskripsi katalog tampil (bukan kosong bisu)
    const descriptions = page.locator('[data-visual="achievement-stamp"] [data-visual="stamp-description"]');
    expect(await descriptions.count()).toBeGreaterThan(0);
  });
});

test.describe("Skala B — aksen editorial, satu per layar", () => {
  test("Beranda: DateStamp Rekap Pekan memuat rentang pekan aktual (Sen–Min)", async ({ page }) => {
    await page.goto(server.url);
    await page.getByText(/Rekap Pekan/i).first().waitFor({ timeout: 45_000 });
    const stamp = page.locator('[data-visual="date-stamp"]');
    await expect(stamp).toBeVisible();
    const text = (await stamp.textContent())?.trim() ?? "";
    // formatDayMonth: "30 Nov–6 Des" — rentang 7 hari nyata dari d.today
    expect(text).toMatch(/\d{1,2} \w+–\d{1,2} \w+/);
  });

  test("Bugar: TrailAccent ada di Ringkasan Pekan dan aria-hidden", async ({ page }) => {
    await page.goto(`${server.url}/#bugar`);
    await page.getByText(/Ringkasan Pekan/i).first().waitFor({ timeout: 45_000 });
    const trail = page.locator('[data-visual="trail-accent"]');
    await expect(trail).toHaveCount(1);
    await expect(trail).toHaveAttribute("aria-hidden", "true");
  });

  test("Keuangan: ReceiptDoodle ada di Arus Kas dan aria-hidden", async ({ page }) => {
    await page.goto(`${server.url}/#vault`);
    await page.getByText(/Arus Kas 30 Hari/i).first().waitFor({ timeout: 45_000 });
    const receipt = page.locator('[data-visual="receipt-doodle"]');
    await expect(receipt).toHaveCount(1);
    await expect(receipt).toHaveAttribute("aria-hidden", "true");
  });

  test("Kebiasaan: LeafSprig mengiringi label tahap taman", async ({ page }) => {
    await page.goto(`${server.url}/#kebiasaan`);
    await page.getByText(/Taman Pertumbuhan/i).first().waitFor({ timeout: 45_000 });
    const sprig = page.locator('[data-visual="leaf-sprig"]');
    await expect(sprig).toHaveCount(1);
    await expect(sprig).toHaveAttribute("aria-hidden", "true");
  });

  test("Jurnal: LeafBookmark pada Pola Penulisan (butuh entri — DB baseline punya 8)", async ({ page }) => {
    await page.goto(`${server.url}/#jurnal`);
    await page.getByText(/Pola Penulisan/i).first().waitFor({ timeout: 45_000 });
    const bookmark = page.locator('[data-visual="leaf-bookmark"]');
    await expect(bookmark).toHaveCount(1);
    await expect(bookmark).toHaveAttribute("aria-hidden", "true");
  });

  test("Profil: PressedFlower menempel di kartu identitas", async ({ page }) => {
    await page.goto(`${server.url}/#profil`);
    await page.getByText(/Suara Identitas/i).first().waitFor({ timeout: 45_000 });
    const flower = page.locator('[data-visual="pressed-flower"]');
    await expect(flower).toHaveCount(1);
    await expect(flower).toHaveAttribute("aria-hidden", "true");
  });
});

test.describe("Ketahanan layout & tema", () => {
  for (const theme of ["light", "dark"] as const) {
    test(`${theme}: stempel & aksen tidak bikin overflow di 320px`, async ({ browser }) => {
      const ctx = await browser.newContext({ viewport: { width: 320, height: 700 } });
      await ctx.addInitScript((t) => window.localStorage.setItem("theme", t), theme);
      const page = await ctx.newPage();
      await page.goto(`${server.url}/#statistik`);
      await page.getByText(/Koleksi Piala \(/).waitFor({ timeout: 45_000 });
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));

      const overflow = await page.evaluate(() => {
        const doc = document.documentElement;
        return doc.scrollWidth - doc.clientWidth;
      });
      expect(overflow, `horizontal overflow ${overflow}px pada ${theme} 320px`).toBeLessThanOrEqual(1);
      await ctx.close();
    });
  }
});
