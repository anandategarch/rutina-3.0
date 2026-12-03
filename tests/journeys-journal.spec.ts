import { execSync } from "node:child_process";
import { rmSync } from "node:fs";
import { test, expect, type Page } from "@playwright/test";
import { bootServer, type TestServer } from "./server-helper";

/**
 * JOURNEY — Jurnal: menulis catatan baru, menyunting lewat drawer
 * "Baca & Edit Catatan", lalu menghapus dengan konfirmasi.
 *
 * DB terisolasi: db/journey-journal.db.
 */
const ROOT = process.cwd();
const DB_PATH = `${ROOT}/db/journey-journal.db`;
const DB_URL = `file:${DB_PATH}`;
const PORT = 3212;

const GREETING = /Selamat (pagi|siang|sore|malam),/;
const TITLE = "Catatan QA Rutina";
const TITLE_EDITED = "Catatan QA (disunting)";
const CONTENT =
  "Catatan perjalanan uji otomatis: menulis, menyunting, lalu menghapus dengan sadar.";

async function expectHomeRendered(page: Page) {
  await expect(page.getByText(GREETING).first()).toBeVisible({ timeout: 45_000 });
}

function navigate(page: Page, hash: string) {
  return page.evaluate((h) => {
    history.pushState(null, "", h);
    window.dispatchEvent(new PopStateEvent("popstate"));
  }, hash);
}

test.describe("Journey Jurnal — tulis, sunting, hapus", () => {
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

  test("menulis catatan baru → kartu tampil di Jurnal", async ({ page }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (e) => pageErrors.push(String(e)));

    await page.goto(server.url, { waitUntil: "domcontentloaded" });
    await expectHomeRendered(page);
    navigate(page, "#jurnal");
    await expect(
      page.getByRole("heading", { name: "Jurnal", exact: true })
    ).toBeVisible({ timeout: 45_000 });
    await expect(page.getByText("Refleksi & arsip tulisanmu")).toBeVisible({ timeout: 45_000 });

    // CTA tulis milik layar Jurnal (FAB overlay sendiri — FAB global tertutup
    // latar overlay layar penuh).
    await page.getByRole("button", { name: "Tulis catatan baru" }).click();
    await expect(page.getByRole("heading", { name: "Tulis Catatan" })).toBeVisible();

    await page.fill("#journal-title", TITLE);
    await page.fill("#journal-content", CONTENT);
    const saved = page.waitForResponse(
      (r) => r.url().includes("/api/journal") && r.request().method() === "POST"
    );
    await page.getByRole("button", { name: "Simpan Catatan" }).click();
    expect((await saved).status()).toBeLessThan(400);

    await expect(page.getByRole("status").first()).toBeVisible({ timeout: 20_000 });
    await expect(page.getByText(TITLE).first()).toBeVisible({ timeout: 20_000 });
    expect(pageErrors).toEqual([]);
  });

  test("menyunting judul lewat drawer Baca & Edit → judul baru tampil", async ({ page }) => {
    await page.goto(server.url, { waitUntil: "domcontentloaded" });
    await expectHomeRendered(page);
    navigate(page, "#jurnal");
    await expect(page.getByText(TITLE).first()).toBeVisible({ timeout: 45_000 });

    // Buka drawer edit: klik kartu catatan.
    await page.getByText(TITLE).first().click();
    await expect(page.getByRole("heading", { name: "Baca & Edit Catatan" })).toBeVisible();

    await page.fill("#edit-title", TITLE_EDITED);
    const saved = page.waitForResponse(
      (r) => r.url().includes("/api/journal") && r.request().method() !== "GET"
    );
    await page.getByRole("button", { name: /^Simpan/ }).first().click();
    expect((await saved).status()).toBeLessThan(400);

    await expect(page.getByText(TITLE_EDITED).first()).toBeVisible({ timeout: 20_000 });
  });

  test("menghapus catatan lewat konfirmasi → kartu hilang", async ({ page }) => {
    await page.goto(server.url, { waitUntil: "domcontentloaded" });
    await expectHomeRendered(page);
    navigate(page, "#jurnal");
    await expect(page.getByText(TITLE_EDITED).first()).toBeVisible({ timeout: 45_000 });

    await page.getByText(TITLE_EDITED).first().click();
    await expect(page.getByRole("heading", { name: "Baca & Edit Catatan" })).toBeVisible();

    await page.getByRole("button", { name: "Hapus catatan" }).click();
    await expect(page.getByText("Hapus catatan ini?")).toBeVisible();

    const deleted = page.waitForResponse(
      (r) => r.url().includes("/api/journal") && r.request().method() === "DELETE"
    );
    await page.getByRole("button", { name: "Hapus", exact: true }).click();
    expect((await deleted).status()).toBeLessThan(400);

    await expect(page.getByText(TITLE_EDITED)).toHaveCount(0, { timeout: 20_000 });
  });
});
