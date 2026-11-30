import { test, expect, type Page, type Browser } from "@playwright/test";
import { existsSync, copyFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { bootServer, type TestServer, type ServerMode } from "./server-helper";

/**
 * STARTUP PERFORMANCE TESTS — Rutina 3.0 (perf/critical-first-load).
 *
 * Melengkapi 16 test integrasi startup.spec.ts (tidak menggantikan): spek ini
 * mengukur waktu sampai Beranda BENAR-BENAR dapat digunakan (teks sapaan +
 * konten misi terlihat) pada berbagai kondisi, dan MENEGAKKAN performance
 * budget — bukan sekadar memperpanjang timeout.
 *
 * PERFORMANCE BUDGET (target p50, jaringan normal, database lokal berisi data):
 *   - First usable home, COLD start server : ≤ 5000 ms
 *   - First usable home, WARM server       : ≤ 3000 ms
 * (p95 dilaporkan ke output; asersi keras pada p50 agar tidak flaky di CI.)
 *
 * Mode server: RUTINA_PERF_SERVER=prod (default) menjalankan build produksi
 * standalone — runtime yang sama dengan deploy Vercel; set "dev" untuk server
 * dev (kompilasi on-demand). Test jalur Turso memakai TURSO_DATABASE_URL=file:
 * … → exercise KODE JALUR ADAPTER libsql produksi (PrismaLibSQL) — memvalidasi
 * path produksi tanpa latensi jaringan cloud (latensi Turso asli diukur manual
 * terhadap https://rutina-30.vercel.app, lihat docs/PERF-FIRST-LOAD.md).
 *
 * Semua skenario memakai browser context BARU per iterasi (cache + localStorage
 * kosong = first visit sungguhan).
 */

const ROOT = process.cwd();
const DB_DIR = join(ROOT, "db");

/**
 * Salinan DB khusus spek perf: spek ini MEMUTASI database yang dipakainya
 * (self-heal drift, seeding profil/katalog) — tanpa salinan, spek perf yang
 * berjalan lebih dulu (urutan file) akan mengubah kondisi awal startup.spec.ts
 * (mis. startup-broken.db sudah ter-heal → skenario 3 tak bisa menguji drift).
 */
function copyDb(source: string, dest: string): string {
  const destPath = join(DB_DIR, dest);
  for (const suffix of ["", "-wal", "-shm"]) rmSync(`${destPath}${suffix}`, { force: true });
  copyFileSync(join(DB_DIR, source), destPath);
  return `file:${destPath}`;
}

const DB = {
  baseline: copyDb("startup-baseline.db", "perf-baseline.db"),
  empty: copyDb("startup-empty.db", "perf-empty.db"),
  broken: copyDb("startup-broken.db", "perf-broken.db"),
} as const;

const MODE: ServerMode = (() => {
  // Auto: pakai build produksi bila tersedia (runtime yang sama dengan deploy
  // Vercel); tanpa build → server dev. Override eksplisit via RUTINA_PERF_SERVER.
  const forced = process.env.RUTINA_PERF_SERVER;
  if (forced === "dev" || forced === "prod") return forced;
  return existsSync(join(process.cwd(), ".next", "standalone", "server.js")) ? "prod" : "dev";
})();

const GREETING = /Selamat (pagi|siang|sore|malam),/;
const SKELETON = ".skeleton-shimmer";

/** Budget first-usable-home (ms) — ketat pada runtime produksi; server dev
 *  mendapat faktor 3 (kompilasi route on-demand adalah artefak development,
 *  bukan karakteristik yang dihadapi pengguna produksi). */
const BUDGET_COLD_MS = MODE === "prod" ? 5_000 : 15_000;
const BUDGET_WARM_MS = MODE === "prod" ? 3_000 : 9_000;

/** Iterasi pengukuran per skenario (p50 + p95 dari N run). */
const RUNS = 3;

function median(arr: number[]): number {
  const s = [...arr].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
}
function p95(arr: number[]): number {
  const s = [...arr].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.ceil(0.95 * s.length) - 1)];
}

/** Waktu dari navigasi sampai teks sapaan Beranda terlihat (first usable home). */
async function timeToFirstUsableHome(page: Page, url: string, timeout = 45_000): Promise<number> {
  const t0 = Date.now();
  await page.goto(url, { waitUntil: "domcontentloaded" });
  await page.getByText(GREETING).first().waitFor({ timeout });
  // Konten misi terlihat (bukan hanya header): heading Daily Focus Hero
  // "Fokus Hari Ini" — penanda kesiapan hero yang stabil di SEMUA state
  // (empty/idle/in-progress/completed). Temuan audit PR#4-E: selector lama
  // /misi hari ini/ berasal dari caption ring komposisi sebelum-hero dan
  // tidak ada lagi di UI (caption ring kini "misi") → timeout di DB berisi misi.
  await expect(page.getByRole("heading", { name: "Fokus Hari Ini" })).toBeVisible({
    timeout: 10_000,
  });
  return Date.now() - t0;
}

/** Iterasi berulang dengan browser context BARU (cache kosong per iterasi). */
async function measureRuns(
  browser: Browser,
  url: string,
  runs: number
): Promise<{ p50: number; p95: number; all: number[] }> {
  const results: number[] = [];
  for (let i = 0; i < runs; i++) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await ctx.newPage();
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    results.push(await timeToFirstUsableHome(page, url));
    expect(errors, "tidak boleh ada uncaught exception").toEqual([]);
    await ctx.close();
  }
  return { p50: median(results), p95: p95(results), all: results };
}

/* ================================================================
 * A — COLD FIRST VISIT TANPA CACHE (server baru + browser baru)
 * ================================================================ */
test.describe(`Perf A/B: first visit — server ${MODE} (DB normal)`, () => {
  let server: TestServer;
  test.beforeAll(async () => {
    server = await bootServer(3130, DB.baseline, { mode: MODE });
  });
  test.afterAll(async () => {
    await server?.stop();
  });

  test("A. cold first visit: first usable home ≤ budget cold (p50)", async ({ browser }) => {
    // Iterasi pertama = server benar-benar cold (request aplikasi pertama).
    const { p50, p95, all } = await measureRuns(browser, server.url, RUNS);
    console.log(`[perf] A cold-${MODE}: p50=${p50}ms p95=${p95}ms runs=${JSON.stringify(all)}`);
    expect(
      p50,
      `first usable home (cold ${MODE}) p50 ${p50}ms melebihi budget ${BUDGET_COLD_MS}ms`
    ).toBeLessThanOrEqual(BUDGET_COLD_MS);
  });

  test("B. warm visit tanpa cache lokal: first usable home ≤ budget warm (p50)", async ({ browser }) => {
    // Server sudah hangat oleh skenario A; browser tetap fresh (context baru).
    const { p50, p95, all } = await measureRuns(browser, server.url, RUNS);
    console.log(`[perf] B warm-${MODE}: p50=${p50}ms p95=${p95}ms runs=${JSON.stringify(all)}`);
    expect(
      p50,
      `first usable home (warm ${MODE}) p50 ${p50}ms melebihi budget ${BUDGET_WARM_MS}ms`
    ).toBeLessThanOrEqual(BUDGET_WARM_MS);
  });

  test("C. jumlah request awal: home duluan, sekunder menyusul (bukan burst serentak)", async ({ page }) => {
    const order: Array<{ t: number; path: string }> = [];
    let homeRespondedAt = 0;
    page.on("request", (r) => {
      if (r.url().includes("/api/")) {
        order.push({ t: Date.now(), path: new URL(r.url()).pathname });
      }
    });
    page.on("response", (r) => {
      // Waktu respons /api/home PERTAMA — acuan bahwa data utama sudah settle.
      if (r.url().includes("/api/home") && homeRespondedAt === 0) homeRespondedAt = Date.now();
    });
    await page.goto(server.url, { waitUntil: "domcontentloaded" });
    await page.getByText(GREETING).first().waitFor({ timeout: 45_000 });
    await page.waitForTimeout(3_000); // beri waktu query sekunder + idle prefetch

    const home = order.find((r) => r.path === "/api/home");
    expect(home, "/api/home harus terkirim").toBeTruthy();
    expect(homeRespondedAt, "/api/home harus merespons").toBeGreaterThan(0);
    // Data sekunder (stats/budgets) TIDAK boleh ditembak bersamaan dengan
    // home — harus menunggu home settle (request dimulai SETELAH respons home).
    // /api/goals dihapus dari daftar: ring "Progres tabungan" dihapus dari
    // Beranda (keputusan produk) sehingga Beranda tidak lagi mem-fetch goals.
    for (const path of ["/api/stats", "/api/budgets"]) {
      const r = order.find((x) => x.path === path);
      expect(r, `${path} harus terkirim setelah home settle`).toBeTruthy();
      expect(
        r!.t,
        `${path} dimulai sebelum /api/home merespons (harus setelahnya, bukan burst serentak)`
      ).toBeGreaterThanOrEqual(homeRespondedAt);
    }
    // Negative assertion eksplisit: goals tidak boleh kembali dimuat Beranda.
    expect(
      order.find((x) => x.path === "/api/goals"),
      "/api/goals tidak diharapkan dari Beranda (query goals dihapus sejak ring tabungan dihapus)"
    ).toBeUndefined();
  });
});

/* ================================================================
 * D — first visit database KOSONG
 * ================================================================ */
test.describe(`Perf D: first visit — database kosong (${MODE})`, () => {
  let server: TestServer;
  test.beforeAll(async () => {
    server = await bootServer(3131, DB.empty, { mode: MODE });
  });
  test.afterAll(async () => {
    await server?.stop();
  });

  test("D. DB kosong: Beranda tampil (empty state) dalam budget warm", async ({ page }) => {
    const t0 = Date.now();
    await page.goto(server.url, { waitUntil: "domcontentloaded" });
    // Copy empty state akurat sejak audit PR#4-B (agenda kosong ≠ belum punya
    // kebiasaan). Regex: cocok untuk hero message maupun EmptyState.
    await page.getByText(/Belum ada misi terjadwal/).first().waitFor({ timeout: 45_000 });
    const elapsed = Date.now() - t0;
    console.log(`[perf] D empty-db: ${elapsed}ms`);
    expect(elapsed).toBeLessThanOrEqual(BUDGET_WARM_MS + 2_000); // + toleransi seeding profil
  });
});

/* ================================================================
 * E — first visit schema drift (self-heal di jalur)
 * ================================================================ */
test.describe(`Perf E: first visit — schema drift + self-heal (${MODE})`, () => {
  let server: TestServer;
  test.beforeAll(async () => {
    server = await bootServer(3132, DB.broken, { mode: MODE });
  });
  test.afterAll(async () => {
    await server?.stop();
  });

  test("E. drift: request PERTAMA tetap 200 (schema-first, tanpa 500 intermiten)", async ({ request }) => {
    // Fix race P2021: dulu request pertama pada DB drift 500 sekali (query
    // berjalan paralel dengan self-heal); kini heal selesai → baru query.
    const res = await request.get(`${server.url}/api/home`);
    expect(res.status()).toBe(200);
  });

  test("E. drift: first usable home dalam budget setelah heal", async ({ page }) => {
    const t0 = Date.now();
    await page.goto(server.url, { waitUntil: "domcontentloaded" });
    await page.getByText(GREETING).first().waitFor({ timeout: 45_000 });
    const elapsed = Date.now() - t0;
    console.log(`[perf] E drift-healed: ${elapsed}ms`);
    expect(elapsed).toBeLessThanOrEqual(BUDGET_WARM_MS + 2_000);
  });
});

/* ================================================================
 * F/G — jalur ADAPTER libsql/Turso (kode jalur produksi)
 * TURSO_DATABASE_URL=file:… → PrismaLibSQL aktif; latensi cloud diukur
 * manual terhadap produksi (docs/PERF-FIRST-LOAD.md).
 * ================================================================ */
test.describe(`Perf F/G: jalur adapter Turso (PrismaLibSQL) — server ${MODE}`, () => {
  let server: TestServer;
  test.beforeAll(async () => {
    // DB baseline yang SAMA dipakai via adapter — membuktikan fast-path
    // sqlite_master + parse kolom + self-heal bekerja pada jalur driver produksi.
    server = await bootServer(3133, DB.baseline, { mode: MODE, tursoUrl: DB.baseline });
  });
  test.afterAll(async () => {
    await server?.stop();
  });

  test("F. cold jalur adapter: health ready + home 200 + budget cold", async ({ request, browser }) => {
    const health = await request.get(`${server.url}/api/health`);
    expect(health.status()).toBe(200);
    const body = (await health.json()) as { ok: boolean; ready: boolean; db: string };
    expect(body.ok).toBe(true);
    expect(body.ready).toBe(true);
    expect(body.db).toBe("turso"); // memastikan adapter aktif, bukan SQLite lokal

    const home = await request.get(`${server.url}/api/home`);
    expect(home.status()).toBe(200);

    const { p50, p95 } = await measureRuns(browser, server.url, RUNS);
    console.log(`[perf] F adapter-cold-${MODE}: p50=${p50}ms p95=${p95}ms`);
    expect(p50).toBeLessThanOrEqual(BUDGET_COLD_MS);
  });

  test("G. warm jalur adapter: budget warm", async ({ browser }) => {
    const { p50, p95 } = await measureRuns(browser, server.url, RUNS);
    console.log(`[perf] G adapter-warm-${MODE}: p50=${p50}ms p95=${p95}ms`);
    expect(p50).toBeLessThanOrEqual(BUDGET_WARM_MS);
  });
});

/* ================================================================
 * H/I/K — ketahanan data lambat: Beranda tidak menunggu data sekunder
 * ================================================================ */
test.describe(`Perf H: /api/stats lambat — Beranda tetap cepat (${MODE})`, () => {
  let server: TestServer;
  test.beforeAll(async () => {
    server = await bootServer(3134, DB.baseline, { mode: MODE });
  });
  test.afterAll(async () => {
    await server?.stop();
  });

  test("H. stats ditunda 4 dtk: first usable home tetap ≤ budget warm", async ({ page }) => {
    await page.route("**/api/stats**", async (route) => {
      await new Promise((r) => setTimeout(r, 4_000));
      const res = await route.fetch();
      await route.fulfill({ response: res });
    });
    const elapsed = await timeToFirstUsableHome(page, server.url);
    console.log(`[perf] H stats-slow: first usable home ${elapsed}ms (stats ditunda 4s)`);
    expect(elapsed).toBeLessThanOrEqual(BUDGET_WARM_MS);
    // Jangan tinggalkan handler route in-flight: rejection-nya akan jatuh ke
    // test BERIKUTNYA (pola "route.fetch: Test ended" lintas-test).
    await page.unrouteAll({ behavior: "ignoreErrors" });
    await page.waitForTimeout(4_500); // stats (4s delay) selesai terfulfill
  });
});

test.describe(`Perf I: /api/home lambat — skeleton jelas, tidak abadi (${MODE})`, () => {
  let server: TestServer;
  test.beforeAll(async () => {
    server = await bootServer(3135, DB.baseline, { mode: MODE });
  });
  test.afterAll(async () => {
    await server?.stop();
  });

  test("I. home ditunda 3 dtk: skeleton tampil selama tunggu, konten datang tepat waktu", async ({ page }) => {
    const HOME_DELAY_MS = 3_000;
    await page.route("**/api/home**", async (route) => {
      await new Promise((r) => setTimeout(r, HOME_DELAY_MS));
      const res = await route.fetch();
      await route.fulfill({ response: res });
    });
    await page.goto(server.url, { waitUntil: "domcontentloaded" });
    // Selama menunggu: skeleton Beranda terlihat (bukan layar kosong/buntu).
    await expect(page.locator(SKELETON).first()).toBeVisible({ timeout: 10_000 });
    // Konten tampil setelah delay — TIDAK infinite loading.
    await page.getByText(GREETING).first().waitFor({ timeout: 30_000 });
    await page.unrouteAll({ behavior: "ignoreErrors" });
  });
});

test.describe(`Perf K: chunk JS lambat — halaman tetap mencapai kondisi akhir (${MODE})`, () => {
  let server: TestServer;
  test.beforeAll(async () => {
    server = await bootServer(3136, DB.baseline, { mode: MODE });
  });
  test.afterAll(async () => {
    await server?.stop();
  });

  test("K. script utama ditunda 2 dtk: first usable home tetap tercapai", async ({ page }) => {
    await page.route(/_next\/static\/.*\.js/, async (route) => {
      await new Promise((r) => setTimeout(r, 2_000));
      const res = await route.fetch();
      await route.fulfill({ response: res });
    });
    const elapsed = await timeToFirstUsableHome(page, server.url, 60_000);
    console.log(`[perf] K js-slow: first usable home ${elapsed}ms (chunk ditunda 2s)`);
    expect(elapsed).toBeLessThanOrEqual(BUDGET_WARM_MS + 4_000);
    await page.unrouteAll({ behavior: "ignoreErrors" });
  });
});

/* ================================================================
 * J — jaringan terputus: kondisi akhir jelas & terbatas (bukan abadi)
 * ================================================================ */
test.describe(`Perf J: jaringan terputus saat first visit (${MODE})`, () => {
  let server: TestServer;
  test.beforeAll(async () => {
    server = await bootServer(3137, DB.baseline, { mode: MODE });
  });
  test.afterAll(async () => {
    await server?.stop();
  });

  test("J. seluruh API diblokir: state error terlihat dalam batas waktu, ada tombol coba lagi", async ({ page }) => {
    await page.route("**/api/**", (route) => route.abort());
    await page.goto(server.url, { waitUntil: "domcontentloaded" });
    // Kondisi akhir JELAS dalam waktu terbatas (retry React Query 2× + render
    // error state) — bukan skeleton abadi.
    await expect(page.getByText(/Ada kendala memuat data/).first()).toBeVisible({ timeout: 40_000 });
    await expect(page.getByRole("button", { name: /Coba Lagi/i }).first()).toBeVisible();
  });
});
