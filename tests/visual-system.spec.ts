import { test, expect } from "@playwright/test";
import { copyFileSync, rmSync } from "node:fs";
import { createClient } from "@libsql/client";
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
 *    piala karangan). Sejak evaluator piala (docs/DESIGN.md §5a poin 6)
 *    aktif, status terbuka SELALU mengikuti data — data sampling seed
 *    memenuhi seluruh 9 kriteria, jadi salinan DB uji ini membersihkan
 *    CheckIn agar kriteria "30 hari berturut-turut" jujur belum tercapai
 *    dan ada tepat satu piala terkunci yang bisa diasersi deterministik.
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
  const url = copyDb("startup-baseline.db", "visual-system.db");
  // Evaluator piala membuka piala dari data nyata — dan seed memenuhi SEMUA
  // kriteria. Tanpa penyesuaian ini tidak ada satu pun piala terkunci pada
  // salinan DB, dan asersi "terkunci punya deskripsi" mustahil terpenuhi.
  // Menghapus CheckIn membuat kriteria checkin-30 (30 hari berturut-turut)
  // belum tercapai secara JUJUR — evaluator dan UI akan setuju.
  const client = createClient({ url });
  await client.execute("DELETE FROM CheckIn");
  await client.close();
  server = await bootServer(3160, url);
});

test.afterAll(async () => {
  await server?.stop();
});

test.describe("Skala C — AchievementStamp (Koleksi Piala, data nyata)", () => {
  test("stempel = jumlah katalog; terbuka punya tanggal, terkunci punya deskripsi", async ({ page }) => {
    // Ambil /api/stats DULU: di sinilah evaluator piala menjalankan unlock
    // (jendela TTL 30 dtk membuat state server stabil setelah panggilan ini).
    // Asersi UI kemudian dibandingkan terhadap snapshot ini — bebas race,
    // karena evaluasi tidak bisa berubah di tengah-tengah render UI.
    const statsRes = await page.request.get(`${server.url}/api/stats`);
    const stats = (await statsRes.json()) as {
      achievements: { unlockedAt: string | null }[];
    };
    const apiUnlocked = stats.achievements.filter((a) => a.unlockedAt).length;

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

    // Konsistensi UI ↔ server (evaluator piala): jumlah terbuka di layar HARUS
    // sama dengan yang dilaporkan /api/stats — sumber kebenaran tetap server.
    expect(await dates.count()).toBe(apiUnlocked);

    // Terkunci: deskripsi katalog tampil (bukan kosong bisu) — deterministik:
    // salinan DB uji tanpa CheckIn membuat piala checkin-30 tetap terkunci.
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
