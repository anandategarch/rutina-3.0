import { execSync } from "node:child_process";
import { rmSync } from "node:fs";
import { test, expect, type Page } from "@playwright/test";
import { bootServer, type TestServer } from "./server-helper";

/**
 * JOURNEY — Keuangan: mencatat transaksi, memeriksa perubahan saldo,
 * menghapus, dan meng-undo-nya (toast "Urungkan").
 *
 * DB terisolasi: db/journey-finance.db.
 */
const ROOT = process.cwd();
const DB_PATH = `${ROOT}/db/journey-finance.db`;
const DB_URL = `file:${DB_PATH}`;
const PORT = 3211;

const GREETING = /Selamat (pagi|siang|sore|malam),/;
const TX_NOTE = "Uji QA Rutina";
const AMOUNT = 12345;

async function expectHomeRendered(page: Page) {
  await expect(page.getByText(GREETING).first()).toBeVisible({ timeout: 45_000 });
}

function navigate(page: Page, hash: string) {
  return page.evaluate((h) => {
    history.pushState(null, "", h);
    window.dispatchEvent(new PopStateEvent("popstate"));
  }, hash);
}

/** Baca angka hero "Total Saldo" (formatRupiah penuh → "Rp\u00A013.750.000"). */
async function readTotalSaldo(page: Page): Promise<number> {
  // Elemen nilai = <p> tepat setelah label "Total Saldo" (CSS sibling) —
  // menghindari teks "X dompet aktif" ikut terbaca di parent.
  const value = page.locator("p:has-text('Total Saldo') + p").first();
  const text = (await value.textContent()) ?? "";
  const digits = text.replace(/[^0-9]/g, "");
  return parseInt(digits, 10);
}

test.describe("Journey Keuangan — catat, saldo, hapus, undo", () => {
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

  test("catat pengeluaran → saldo hero berkurang tepat sebesar nominal → baris transaksi tampil", async ({ page }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (e) => pageErrors.push(String(e)));

    await page.goto(server.url, { waitUntil: "domcontentloaded" });
    await expectHomeRendered(page);
    navigate(page, "#vault");
    await expect(page.getByText("Total Saldo")).toBeVisible({ timeout: 45_000 });
    const before = await readTotalSaldo(page);
    expect(before).toBeGreaterThan(AMOUNT);

    // Buka sheet transaksi.
    await page.getByRole("button", { name: "Buka Tindakan Cepat" }).click();
    await page.getByRole("button", { name: "Catat Transaksi" }).click();
    await expect(page.getByRole("heading", { name: "Catat Transaksi" })).toBeVisible();

    // Tipe default "Keluar" (pengeluaran). Isi nominal + kategori + dompet + catatan.
    await page.fill("#tx-amount", String(AMOUNT));
    await page.locator("#tx-category").click();
    await page.getByRole("option", { name: "Lainnya" }).click();
    await page.locator("#tx-wallet").click();
    await page.getByRole("option", { name: "Bank BCA" }).click();
    await page.fill("#tx-note", TX_NOTE);

    const saved = page.waitForResponse(
      (r) => r.url().includes("/api/transactions") && r.request().method() === "POST"
    );
    await page.getByRole("button", { name: "Simpan Transaksi" }).click();
    const res = await saved;
    expect(res.status()).toBeLessThan(400);

    // Stempel sukses + hero berkurang tepat sebesar nominal.
    await expect(page.getByRole("status").first()).toBeVisible({ timeout: 20_000 });
    await expect
      .poll(async () => readTotalSaldo(page), { timeout: 20_000 })
      .toBe(before - AMOUNT);

    // Baris transaksi terlihat (label = catatan).
    await expect(page.getByText(TX_NOTE).first()).toBeVisible({ timeout: 20_000 });
    expect(pageErrors).toEqual([]);
  });

  test("hapus transaksi → saldo kembali → undo memulihkan transaksi & saldo", async ({ page }) => {
    await page.goto(server.url, { waitUntil: "domcontentloaded" });
    await expectHomeRendered(page);
    navigate(page, "#vault");
    await expect(page.getByText(TX_NOTE).first()).toBeVisible({ timeout: 45_000 });
    const withTx = await readTotalSaldo(page);

    // Buka menu aksi baris → Hapus → konfirmasi dialog.
    await page.getByRole("button", { name: `Aksi transaksi ${TX_NOTE}` }).first().click();
    await page.getByRole("button", { name: `Hapus transaksi ${TX_NOTE}` }).first().click();
    await expect(page.getByText("Hapus transaksi ini?")).toBeVisible();
    const deleted = page.waitForResponse(
      (r) => r.url().includes("/api/transactions") && r.request().method() === "DELETE"
    );
    await page.getByRole("button", { name: "Hapus", exact: true }).click();
    expect((await deleted).status()).toBeLessThan(400);

    // Toast undo muncul (jendela 7 dtk) — saldo sudah disesuaikan.
    await expect(
      page.getByRole("button", { name: "Urungkan" })
    ).toBeVisible({ timeout: 20_000 });
    await expect
      .poll(async () => readTotalSaldo(page), { timeout: 20_000 })
      .toBe(withTx + AMOUNT);

    // Undo: transaksi dibuat ulang, saldo kembali.
    const restored = page.waitForResponse(
      (r) => r.url().includes("/api/transactions") && r.request().method() === "POST"
    );
    await page.getByRole("button", { name: "Urungkan" }).click();
    expect((await restored).status()).toBeLessThan(400);
    await expect
      .poll(async () => readTotalSaldo(page), { timeout: 20_000 })
      .toBe(withTx);
    await expect(page.getByText(TX_NOTE).first()).toBeVisible({ timeout: 20_000 });
  });
});
