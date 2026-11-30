import { test, expect } from "@playwright/test";
import { copyFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { bootServer, type TestServer } from "./server-helper";

/**
 * DAILY FOCUS HERO — REGRESI PERILAKU (temuan audit PR#4-F).
 *
 * PR #4 mengubah komposisi Beranda (Daily Focus Hero full-width) tanpa
 * menyertakan satu pun tes. Spek ini menutup celahnya: perilaku hero per
 * state dan interaksi chip "misi berikutnya" — bukan hanya tampilan.
 *
 * Cakupan state (turunan data aktual, docs/DESIGN.md §4b):
 *   empty       → tanpa misi terjadwal: SATU CTA tambah (di hero), copy
 *                 tidak mengklaim "kebiasaan pertama" (temuan A & B)
 *   in-progress → chip misi berikutnya; misi DI LUAR preview kuota tetap
 *                 dicapai: chip mengekspansi daftar + scroll + fokus ke
 *                 baris misi (temuan C)
 *   completed+closing ritual sudah DITUTUP → tanpa CTA "Tutup Hari",
 *                 ada pesan "Hari ini sudah ditutup" (temuan D)
 *
 * Layout (temuan F): label hero diberi marker data-audit-full-label dan
 * dijaga regresi text-clipping.spec.ts (8 viewport × light/dark). Spek ini
 * menambah asersi state pada viewport 320px (terkecil) dan 390px.
 *
 * DB: salinan startup-empty.db (profil ter-seed otomatis saat boot, isi
 * habit/transaksi kosong) → keadaan awal deterministik; data skenario
 * dibuat via API agar perilaku end-to-end teruji.
 */

const ROOT = process.cwd();
const DB_DIR = join(ROOT, "db");

function copyDb(source: string, dest: string): string {
  const destPath = join(DB_DIR, dest);
  for (const suffix of ["", "-wal", "-shm"]) rmSync(`${destPath}${suffix}`, { force: true });
  copyFileSync(join(DB_DIR, source), destPath);
  return `file:${destPath}`;
}

const GREETING = /Selamat (pagi|siang|sore|malam),/;
const HERO_SECTION = 'section[aria-label="Fokus hari ini"]';
const HERO_TITLE = '[data-audit-full-label="hero-title"]';
const HERO_MESSAGE = '[data-audit-full-label="hero-message"]';
const HERO_SUBMESSAGE = '[data-audit-full-label="hero-submessage"]';
const HERO_NEXT_MISSION = '[data-audit-full-label="hero-next-mission"]';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Panggilan API dengan retry: server dev mengkompilasi route on-demand —
 *  request pertama bisa lambat/terputus; 4xx (body salah) langsung gagal. */
async function api<T>(base: string, path: string, init?: RequestInit): Promise<T> {
  const deadline = Date.now() + 90_000;
  let lastErr = "";
  while (Date.now() < deadline) {
    let res: Response;
    try {
      res = await fetch(base + path, {
        ...init,
        headers: { "content-type": "application/json", ...(init?.headers ?? {}) },
        signal: AbortSignal.timeout(30_000),
      });
    } catch (e) {
      lastErr = e instanceof Error ? e.message : String(e);
      await sleep(700);
      continue;
    }
    if (res.status >= 500) {
      lastErr = `HTTP ${res.status}`;
      await sleep(700);
      continue;
    }
    if (!res.ok) {
      throw new Error(`${path} gagal (HTTP ${res.status}): ${await res.text().catch(() => "")}`);
    }
    return (await res.json()) as T;
  }
  throw new Error(`${path} tidak merespons sukses: ${lastErr}`);
}

async function gotoHome(page: import("@playwright/test").Page, url: string) {
  await page.goto(url, { waitUntil: "domcontentloaded" });
  await page.getByText(GREETING).first().waitFor({ timeout: 45_000 });
  await expect(page.locator(HERO_TITLE)).toBeVisible();
}

interface HabitRes {
  habit: { id: string; name: string; timeOfDay: string };
}

/* ================================================================
 * State EMPTY — viewport 320px (terkecil yang didukung)
 * ================================================================ */
test.describe("Daily Focus Hero — state empty (320px)", () => {
  let server: TestServer;
  test.beforeAll(async () => {
    server = await bootServer(3150, copyDb("startup-empty.db", "hero-empty.db"));
  });
  test.afterAll(async () => {
    await server?.stop();
  });

  test("A. copy akurat + SATU CTA tambah (tanpa duplikat header/EmptyState)", async ({ page }) => {
    await gotoHome(page, server.url);

    // Pesan kontekstual hero: netral, tidak mengklaim "kebiasaan pertama"
    // (temuan B — agenda kosong tidak berarti belum punya kebiasaan).
    await expect(page.locator(HERO_MESSAGE)).toHaveText("Belum ada misi terjadwal hari ini.");
    await expect(page.locator(HERO_SUBMESSAGE)).toHaveText(
      "Tambah kebiasaan baru, atau atur jadwal di Taman."
    );

    // EmptyState agenda: copy selaras (temuan B).
    await expect(page.getByText("Misi mengikuti jadwal kebiasaan")).toBeVisible();

    // CTA tambah kebiasaan HIDUP di hero — tepat satu (temuan A: sebelumnya
    // 3 tombol untuk aksi yang sama: hero + header "Tambah" + EmptyState).
    const addButtons = page.getByRole("button", { name: "Tambah Kebiasaan" });
    await expect(addButtons).toHaveCount(1);
    await expect(page.getByRole("button", { name: "Tambah", exact: true })).toHaveCount(0);

    // State empty: tanpa CTA ritual/kuning lain di hero.
    await expect(page.locator(`${HERO_SECTION} button`, { hasText: "Tutup Hari" })).toHaveCount(0);
  });
});

/* ================================================================
 * Chip misi berikutnya + ritual sudah ditutup — viewport 390px
 * (data dibuat via API supaya keadaan deterministik)
 * ================================================================ */
test.describe("Daily Focus Hero — chip & Tutup Hari (390px)", () => {
  let server: TestServer;
  let eveningId = "";
  let eveningName = "";

  test.beforeAll(async () => {
    server = await bootServer(3151, copyDb("startup-empty.db", "hero-missions.db"));
  });
  test.afterAll(async () => {
    await server?.stop();
  });

  test("B. in-progress: chip menuju baris misi yang DI LUAR preview kuota", async ({ page }) => {
    // Susun keadaan deterministik: 3 pagi + 3 siang + 2 malam (semua harian).
    // Preview kolaps memakai kuota 6 item / 3 per kelompok → 6 misi pagi+siang
    // menghabiskan kuota; baris MALAM tidak dirender (tersembunyi).
    const names: Array<[string, string]> = [
      ["Minum air pagi", "morning"],
      ["Stretching pagi", "morning"],
      ["Baca jurnal pagi", "morning"],
      ["Jalan santai siang", "afternoon"],
      ["Review catatan siang", "afternoon"],
      ["Senam mata siang", "afternoon"],
      ["Stretching malam", "evening"],
      ["Baca buku malam", "evening"],
    ];
    const ids: Array<{ id: string; timeOfDay: string }> = [];
    for (const [name, timeOfDay] of names) {
      const r = await api<HabitRes>(server.url, "/api/habits", {
        method: "POST",
        body: JSON.stringify({ name, timeOfDay, scheduleType: "daily" }),
      });
      ids.push({ id: r.habit.id, timeOfDay });
    }
    const evening = ids.filter((h) => h.timeOfDay === "evening");
    eveningId = evening[0].id;
    eveningName = "Stretching malam";

    // Selesaikan 6 misi pagi+siang via API (log hari ini status done).
    for (const h of ids.filter((x) => x.timeOfDay !== "evening")) {
      await api(server.url, `/api/habits/${h.id}/check`, {
        method: "POST",
        body: JSON.stringify({}),
      });
    }

    await gotoHome(page, server.url);

    // Hero in-progress dari data nyata: 6 dari 8.
    await expect(page.locator(HERO_MESSAGE)).toHaveText("6 dari 8 misi sudah selesai.");

    // Baris misi malam TIDAK ada di preview kolaps (kuota habis).
    await expect(page.locator(`#agenda-row-${eveningId}`)).toHaveCount(0);

    // Chip hero menunjuk misi malam — misi yang sekarang tersembunyi.
    await expect(page.locator(HERO_NEXT_MISSION)).toHaveText(eveningName);

    // Temuan C: ketuk chip → daftar meluas, scroll + fokus LANGSUNG ke baris.
    await page.getByRole("button", { name: /Menuju misi Stretching malam/ }).click();
    const row = page.locator(`#agenda-row-${eveningId}`);
    await expect(row).toHaveCount(1);
    await expect(row).toBeVisible();
    await expect(row).toBeFocused();
    await expect(row).toBeInViewport();
  });

  test("C. completed + ritual sudah ditutup: tanpa CTA Tutup Hari", async ({ page }) => {
    // Selesaikan 2 misi malam tersisa → semua misi selesai.
    const habits = await api<{ habits: Array<{ id: string; name: string }> }>(
      server.url,
      "/api/habits"
    );
    for (const h of habits.habits.filter((x) => x.name === "Stretching malam" || x.name === "Baca buku malam")) {
      await api(server.url, `/api/habits/${h.id}/check`, { method: "POST", body: JSON.stringify({}) });
    }

    // Syarat dayClose.closed: ada transaksi HARI INI + entri jurnal HARI INI.
    const wallet = await api<{ wallet: { id: string } }>(server.url, "/api/wallets", {
      method: "POST",
      body: JSON.stringify({ name: "Kas uji hero", type: "cash", initialBalance: 50_000 }),
    });
    await api(server.url, "/api/transactions", {
      method: "POST",
      body: JSON.stringify({ type: "expense", amount: 12_000, walletId: wallet.wallet.id, category: "uji" }),
    });
    await api(server.url, "/api/journal", {
      method: "POST",
      body: JSON.stringify({ title: "Refleksi uji", content: "Hari penuh eksperimen yang ternyata berguna." }),
    });

    await gotoHome(page, server.url);

    // Hero completed; dayClose.closed true (semua syarat terpenuhi).
    await expect(page.locator(HERO_MESSAGE)).toHaveText("Semua misi hari ini sudah selesai.");
    await expect(page.locator(HERO_SUBMESSAGE)).toHaveText(
      "Hari ini sudah ditutup. Selamat beristirahat."
    );

    // Temuan D: aksi ritual yang sudah selesai tidak ditawarkan lagi.
    // (Ditilik ke hero — tombol ikon "Buka Jurnal" di header Beranda bukan
    // bagian dari keputusan CTA hero.)
    await expect(page.locator(`${HERO_SECTION} button`, { hasText: "Tutup Hari" })).toHaveCount(0);
    await expect(page.locator(`${HERO_SECTION} button`, { hasText: "Buka Jurnal" })).toHaveCount(1);

    // Kartu Tutup Hari di bawah ikut berubah ke keadaan tertutup (gold).
    await expect(page.getByText("Hari ditutup rapi")).toBeVisible();
  });
});
