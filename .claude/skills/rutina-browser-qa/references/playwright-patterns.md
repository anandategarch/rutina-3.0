# Pola Playwright Rutina (TS)

Baca ini SEBELUM menulis/mengubah test. Semua pola diambil dari test
existing yang sudah hijau — jangan menemukan sintaks baru.

## 1. Boot server + DB terisolasi per suite

```ts
import { execSync } from "node:child_process";
import { rmSync } from "node:fs";
import { test, expect } from "@playwright/test";
import { bootServer, type TestServer } from "./server-helper";

const ROOT = process.cwd();
const DB_PATH = `${ROOT}/db/journey-<domain>.db`;   // file sendiri per domain
const DB_URL = `file:${DB_PATH}`;
const PORT = 321x; // journey: 3210-3219; startup: 3110-3113; perf: 3130-3137; visual: 3140/3150/3160

test.describe("Journey <domain>", () => {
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
  test.afterAll(async () => { await server?.stop(); });
});
```

- `scripts/seed.ts` idempoten & deterministik (habit "Minum 8 gelas air",
  wallet "Bank BCA"/"GoPay"/"Tunai", jurnal 8 entri, dll.).
- Jangan seed data yang tidak dipakai suite — cukup seed standar, lalu
  buat data perjalanan MELALUI UI (itulah yang diuji).
- Server dev menulis log ke `/tmp/rutina-testserver-<port>.log`.

## 2. Navigasi

Bottom nav (role button, exact name): `Beranda` `Bugar` `Keuangan`
`Kebiasaan`. Overlay (Jurnal/Statistik/Profil): FAB `Buka Tindakan Cepat`
→ drawer `Tindakan Cepat` → tombol `Jurnal`/`Statistik`/`Profil` di
grup "Pintasan" — atau langsung lewat hash:

```ts
await page.goto(server.url, { waitUntil: "domcontentloaded" });
await expect(page.getByText(/Selamat (pagi|siang|sore|malam),/).first())
  .toBeVisible({ timeout: 45_000 });           // first-assert: toleransi kompilasi dev

// Navigasi programatik via hash (app-shell sinkron popstate):
await page.evaluate(() => {
  history.pushState(null, "", "#kebiasaan");
  window.dispatchEvent(new PopStateEvent("popstate"));
});
```

Hash valid: `#bugar` `#vault` `#kebiasaan` `#jurnal` `#statistik` `#profil`.
Subtab Bugar: `tab "Latihan" | "Asupan" | "Tubuh"` (role tab).

Membuka sheet pencatatan (dari mana saja): FAB → grid tombol
`Tambah Kebiasaan` / `Catatan Jurnal` / `Catat Transaksi` / `Catat Latihan` /
`Catat Asupan` / `Check-in Harian`. Alternatif: command palette
(`page.keyboard.press("Control+k")` → ketik → Enter).

## 3. Menutup overlay & sheet

- Escape menutup sheet/drawer/palette (overlay tetap di layar penuh).
- Tombol `Kembali` menutup overlay layar penuh.
- Back browser juga menutup overlay (overlay history) — diuji dengan
  `page.goBack()`.

## 4. Konvensi form (sheet)

- Input punya `id` + `<label htmlFor>`: `habit-name`, `tx-amount`,
  `tx-category`, `tx-wallet`, `tx-date`, `tx-note`, `wo-duration`,
  `wo-distance`, `wo-title`, `journal-title`, `journal-content`.
  Pakai `page.fill("#id", ...)` atau `getByLabel`.
- Chip pilihan = role button dengan nama lengkap (mis. `Masuk`, `Keluar`,
  `Transfer`; mood: `Mood: Baik (4)`).
- Select shadcn = `getByRole("combobox", { name: ... })` → click →
  `getByRole("option", { name: ... })`.
- Submit = `SaveButton` label: `Simpan Kebiasaan` / `Simpan Transaksi` /
  `Simpan Latihan` / `Simpan Catatan`.
- Validasi inline: `role="alert"` (`FieldError` di bawah field,
  `SaveErrorBanner` di footer). Keberhasilan = stempel SavePop
  (`role="status"` + `aria-live="polite"`).

## 5. Kondisi yang benar-benar ditunggu

```ts
// Stempel sukses muncul (server + UI sinkron):
await expect(page.getByRole("status").first()).toBeVisible();

// Data tersimpan & cache: reload lalu data tetap ada:
await page.reload({ waitUntil: "domcontentloaded" });
await expect(page.getByText("...")).toBeVisible();

// Tunggu response API spesifik (mis. simpan transaksi):
await page.waitForResponse((r) => r.url().includes("/api/transactions") && r.request().method() === "POST");
```

## 6. Kesehatan browser

```ts
const pageErrors: string[] = [];
page.on("pageerror", (e) => pageErrors.push(String(e)));
page.on("console", (m) => { if (m.type() === "error") consoleErrors.push(m.text()); });
// di akhir test:
expect(pageErrors).toEqual([]);
expect(consoleErrors).toEqual([]);   // kecuali skenario galat yang memang diuji
```

## 7. Matrix responsif & tema

```ts
for (const vp of [{ width: 320 }, { width: 390 }, { width: 768 },
                  { width: 1024 }, { width: 1440 }]) {
  await page.setViewportSize({ width: vp.width, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth))
    .toBeLessThanOrEqual(vp.width + 1);   // tanpa overflow horizontal
}

// Tema: toggles ada di Profil ("Mode gelap" switch, aria-label "Mode gelap"),
// atau emulasi: await page.emulateMedia({ colorScheme: "dark" });
// Dark Rutina di-toggle user (next-themes) — untuk perubahan visual, uji
// DUA tema eksplisit lewat switch, bukan hanya emulasi OS.
```

## 8. Undo (keuangan/jurnal)

Hapus transaksi → toast sonner dengan tombol `Urungkan` (7 dtk window).
Pola: click hapus → `expect(getByRole("button", { name: "Urungkan" }))`
visible → click → data kembali (saldo/kartu pulih). Toast error kanal
lain tetap boleh (`toast.error`) — yang diuji adalah perilaku, bukan gaya.

## 9. Verifikasi agregat statistik vs sumber

Jangan percaya angka layar — bandingkan dengan payload API mentah:

```ts
const [stats, home] = await Promise.all([
  (await request.get(`${server.url}/api/stats`)).json(),
  (await request.get(`${server.url}/api/home`)).json(),
]);
// lalu expect(getByText(...)) di layar sesuai angka yang dihitung ulang
// dari payload (mis. totalXp, jumlah latihan, streak terpanjang).
```

## 10. Ekspor/backup (profil)

Tombol `Ekspor Cadangan JSON` memicu unduhan → tangkap dengan event
`page.waitForEvent("download")` → `download.path()` → baca file →
`JSON.parse` → assert struktur (`exportedAt` string, kumpulan data ada).
Restore: unggah lewat `page.setInputFiles('input[type=file]', path)` —
input tersembunyi menerima file langsung, dialog konfirmasi muncul;
ketik `PULIHKAN DATA` → `Ya, Pulihkan`.
