import { test, expect, type Page } from "@playwright/test";
import { bootServer, waitForApi, type TestServer } from "./server-helper";

/**
 * STARTUP INTEGRATION TESTS — Rutina 3.0.
 *
 * Mereproduksi & menjaga perbaikan insiden produksi 2026-11-29: "Ada kendala
 * memuat data" + infinite loading pada pembukaan pertama (akar: P2021 tabel
 * katalog tak pernah dibuat di Turso produksi → seluruh route yang meng-await
 * ensureBootData 500).
 *
 * DEFINITION OF DONE setiap skenario first-visit: halaman mencapai kondisi
 * akhir yang JELAS (konten beranda / state error dengan tombol coba lagi) —
 * tidak pernah loading tanpa akhir.
 */
const ROOT = process.cwd();
const DB = {
  baseline: `file:${ROOT}/db/startup-baseline.db`,
  empty: `file:${ROOT}/db/startup-empty.db`,
  broken: `file:${ROOT}/db/startup-broken.db`,
  unreachable: `file:${ROOT}/db/db-notdir/x.db`,
} as const;

const GREETING = /Selamat (pagi|siang|sore|malam),/;
const ERROR_ALERT = /Ada kendala memuat data/;

/** Beranda dianggap tampil: sapaan + nama profil terlihat. */
async function expectHomeRendered(page: Page) {
  await expect(page.getByText(GREETING).first()).toBeVisible({
    timeout: 45_000,
  });
}

/* ================================================================
 * SKENARIO 1-3 — first visit: DB normal, DB kosong, DB berisi data
 * ================================================================ */
test.describe("Skenario 1: first visit tanpa cache — DB normal (baseline)", () => {
  let server: TestServer;
  test.beforeAll(async () => {
    server = await bootServer(3110, DB.baseline);
  });
  test.afterAll(async () => {
    await server?.stop();
  });

  test("beranda tampil tanpa cache & tanpa infinite loading (#1, #14)", async ({ page }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(String(err)));
    await page.goto(server.url, { waitUntil: "domcontentloaded" });
    await expectHomeRendered(page); // kondisi akhir: konten
    await expect(page.getByText(ERROR_ALERT)).toHaveCount(0);
    expect(pageErrors, "tidak boleh ada uncaught exception").toEqual([]);
  });

  test("API wajib startup semuanya 200 dan respons CORS benar (#9)", async ({ request }) => {
    for (const ep of ["home", "stats", "budgets", "goals", "habits"]) {
      const res = await request.get(`${server.url}/api/${ep}`);
      expect(res.status(), `GET /api/${ep}`).toBe(200);
      expect(res.headers()["access-control-allow-origin"]).toBe("*");
    }
  });

  test("preflight OPTIONS dijawab 204 + header CORS — konteks Origin null (#10)", async ({ request }) => {
    const res = await request.fetch(`${server.url}/api/home`, { method: "OPTIONS" });
    expect(res.status()).toBe(204);
    expect(res.headers()["access-control-allow-origin"]).toBe("*");
    expect(res.headers()["access-control-allow-methods"]).toContain("GET");
    // Origin literal "null" (iframe sandboxed Preview Panel) dijawab normal.
    const get = await request.get(`${server.url}/api/home`, {
      headers: { Origin: "null" },
    });
    expect(get.status()).toBe(200);
    expect(get.headers()["access-control-allow-origin"]).toBe("*");
  });

  test("health readiness melaporkan seluruh tabel wajib ada", async ({ request }) => {
    const res = await request.get(`${server.url}/api/health`);
    expect(res.status()).toBe(200);
    const body = (await res.json()) as { ok: boolean; ready: boolean };
    expect(body.ok).toBe(true);
    expect(body.ready).toBe(true);
  });

  test("navigasi seluruh tab utama + overlay (#13)", async ({ page }) => {
    await page.goto(server.url, { waitUntil: "domcontentloaded" });
    await expectHomeRendered(page);
    for (const tab of ["Bugar", "Keuangan", "Kebiasaan", "Beranda"]) {
      await page.getByRole("button", { name: tab, exact: true }).first().click();
      await page.waitForTimeout(700);
    }
    await expectHomeRendered(page);

    // Overlay Statistik via pintasan drawer → tutup drawer → layar penuh tampil.
    await page.getByRole("button", { name: "Buka Tindakan Cepat" }).click();
    await page.getByRole("button", { name: "Statistik" }).click();
    await page.keyboard.press("Escape"); // tutup drawer — overlay tetap terbuka
    await expect(page.getByText("Pola & tren semua modulmu")).toBeVisible({ timeout: 45_000 });
    await page.getByRole("button", { name: "Kembali" }).click();
    await expectHomeRendered(page);

    // Overlay Profil.
    await page.getByRole("button", { name: "Buka Tindakan Cepat" }).click();
    await page.getByRole("button", { name: "Profil" }).click();
    await page.keyboard.press("Escape");
    await expect(page.getByText("Pengaturan & data pribadimu")).toBeVisible({ timeout: 45_000 });
  });

  test("viewport 390/768/1440: tanpa overflow horizontal, navigasi bawah terlihat", async ({ page }) => {
    for (const vp of [
      { width: 390, height: 844 },
      { width: 768, height: 1024 },
      { width: 1440, height: 900 },
    ]) {
      await page.setViewportSize(vp);
      await page.goto(server.url, { waitUntil: "domcontentloaded" });
      await expectHomeRendered(page);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth
      );
      expect(overflow, `viewport ${vp.width}x${vp.height}`).toBeLessThanOrEqual(1);
      await expect(page.getByRole("navigation", { name: "Navigasi utama" })).toBeVisible();
    }
  });

  test("kegagalan /api/stats tidak menjatuhkan Beranda (#7, #12)", async ({ page }) => {
    // Blokir stats (simulasi API 500/timeout) — beranda (data utama) harus tetap tampil.
    await page.route("**/api/stats**", (route) =>
      route.fulfill({ status: 500, contentType: "application/json", body: '{"error":"x"}' })
    );
    await page.goto(server.url, { waitUntil: "domcontentloaded" });
    await expectHomeRendered(page);
    await expect(page.getByText(ERROR_ALERT)).toHaveCount(0); // stats gagal ≠ layar error
  });

  test("API 504 pada stats: beranda tetap tampil (partial success) (#7)", async ({ page }) => {
    await page.route("**/api/stats**", (route) =>
      route.fulfill({ status: 504, contentType: "text/html", body: "<html></html>" })
    );
    await page.goto(server.url, { waitUntil: "domcontentloaded" });
    await expectHomeRendered(page);
  });

  test("offline cache: data tersimpan tetap tampil saat API mati (#11)", async ({ page }) => {
    await page.goto(server.url, { waitUntil: "domcontentloaded" });
    await expectHomeRendered(page);
    // Setelah sukses (cache terisi), matikan seluruh API home lalu reload.
    await page.route("**/api/home**", (route) => route.abort());
    await page.reload({ waitUntil: "domcontentloaded" });
    await expectHomeRendered(page); // dipulihkan dari snapshot localStorage
  });
});

/* ================================================================
 * SKENARIO 2 — first visit dengan database KOSONG
 * ================================================================ */
test.describe("Skenario 2: first visit — database kosong", () => {
  let server: TestServer;
  test.beforeAll(async () => {
    server = await bootServer(3111, DB.empty);
  });
  test.afterAll(async () => {
    await server?.stop();
  });

  test("beranda tampil dengan empty state, bukan error/loading abadi (#2, #14)", async ({ page }) => {
    await page.goto(server.url, { waitUntil: "domcontentloaded" });
    // Copy empty state akurat sejak audit PR#4-B: agenda kosong TIDAK berarti
    // belum punya kebiasaan (agenda disaring jadwal hari ini). Regex agar
    // robust terhadap hero message maupun EmptyState (keduanya memakai frasa ini).
    await expect(page.getByText(/Belum ada misi terjadwal/).first()).toBeVisible({
      timeout: 45_000,
    });
    await expect(page.getByText(ERROR_ALERT)).toHaveCount(0);
  });

  test("kartu kutipan tetap terisi (katalog di-seed otomatis)", async ({ request }) => {
    const res = await request.get(`${server.url}/api/quote`);
    expect(res.status()).toBe(200);
    const body = (await res.json()) as { quote: { text: string } | null };
    expect(body.quote, "katalog kutipan harus terisi di DB baru").not.toBeNull();
  });
});

/* ================================================================
 * SKENARIO 3 — REGRESI INSIDEN: drift skema produksi (tabel katalog
 * hilang) — self-heal harus memperbaikinya on-boot
 * ================================================================ */
test.describe("Skenario 3: DB drift (tabel katalog dibuang) — self-heal", () => {
  let server: TestServer;
  test.beforeAll(async () => {
    server = await bootServer(3112, DB.broken);
  });
  test.afterAll(async () => {
    await server?.stop();
  });

  test("SEBELUM request pertama: health melaporkan tabel hilang (ready:false)", async ({ request }) => {
    const res = await request.get(`${server.url}/api/health`);
    expect(res.status()).toBe(200);
    const body = (await res.json()) as {
      ok: boolean;
      ready: boolean;
      tables: { missing?: string[] };
    };
    expect(body.ok).toBe(true);
    expect(body.ready).toBe(false);
    expect(body.tables.missing ?? []).toContain("Quote");
  });

  test("SETELAH request pertama: self-heal membuat tabel — semua API pulih", async ({ request }) => {
    // home memicu ensureBootData → ensureSchema → DDL aditif.
    await waitForApi(`${server.url}/api/home`, (s) => s === 200);
    for (const ep of ["stats", "habits", "profile", "quote", "exercises", "food-items"]) {
      const res = await request.get(`${server.url}/api/${ep}`);
      expect(res.status(), `GET /api/${ep} pasca self-heal`).toBe(200);
    }
    const health = await request.get(`${server.url}/api/health`);
    const body = (await health.json()) as { ready: boolean };
    expect(body.ready).toBe(true);
  });

  test("first visit pada DB ter-heal: beranda tampil (#5 self-heal)", async ({ page }) => {
    await page.goto(server.url, { waitUntil: "domcontentloaded" });
    await expectHomeRendered(page);
    await expect(page.getByText(ERROR_ALERT)).toHaveCount(0);
  });
});

/* ================================================================
 * SKENARIO 4 — database tidak terjangkau: state error yang jelas
 * ================================================================ */
test.describe("Skenario 4: database tidak dapat dihubungi", () => {
  let server: TestServer;
  test.beforeAll(async () => {
    server = await bootServer(3113, DB.unreachable);
  });
  test.afterAll(async () => {
    await server?.stop();
  });

  test("health jujur 500 (#4)", async ({ request }) => {
    await waitForApi(`${server.url}/api/health`, (s) => s >= 500);
    const res = await request.get(`${server.url}/api/health`);
    expect(res.status()).toBe(500);
  });

  test("UI: state error terlihat dengan tombol coba lagi — BUKAN loading abadi (#4, #6, #8, #14)", async ({ page }) => {
    await page.goto(server.url, { waitUntil: "domcontentloaded" });
    // Kondisi akhir: state error LoadErrorState muncul (auto-retry tetap berjalan,
    // tapi statusnya JELAS — bukan skeleton abadi).
    await expect(page.getByText(ERROR_ALERT).first()).toBeVisible({ timeout: 60_000 });
    await expect(page.getByText(ERROR_ALERT).first()).toBeVisible();
    await expect(page.getByRole("button", { name: /Coba Lagi/i }).first()).toBeVisible();
  });
});
