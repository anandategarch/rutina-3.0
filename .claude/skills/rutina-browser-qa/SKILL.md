---
name: rutina-browser-qa
description: "Pengujian browser nyata untuk Rutina 3.0 (Playwright TypeScript, @playwright/test, konfigurasi tunggal playwright.config.ts). WAJIB dipakai saat: membuat fitur baru, memperbaiki bug, mengubah interaksi UI, navigasi, loading/error state, sheet/drawer/modal/dialog, menyelesaikan regresi, atau memvalidasi pekerjaan sebelum dinyatakan selesai. Mencakup test perjalanan pengguna (habit, bugar, keuangan+undo, jurnal, statistik, profil), state testing, responsive 320-1440px, tema terang/gelap, dan kesehatan browser (console error, exception, overflow, clipping, accessible name, keyboard focus)."
---

# Rutina Browser QA

Pengujian aplikasi lewat browser NYATA — bukan hanya "build berhasil".
Adaptasi disiplin `anthropics/skills` (webapp-testing) di atas infrastruktur
Rutina yang sudah ada. Pekerjaan UI **belum selesai** sampai lapisan ini hijau.

## Kapan WAJIB dipakai

- Membuat fitur baru (layar, kartu, sheet, dialog, alur pencatatan).
- Memperbaiki bug apa pun yang bisa dilihat/di-klik pengguna.
- Mengubah interaksi, navigasi, overlay (sheet/drawer/modal/dialog), atau
  state loading/empty/error/retry/offline.
- Menyelesaikan regresi — test yang membuktikan perbaikan HARUS ditulis
  (regresi yang sama tidak boleh kembali diam-diam).
- Sebelum menyatakan pekerjaan selesai ("Definition of Done", di bawah).

## Non-negotiable

1. **Playwright TypeScript + `@playwright/test` saja.** Tidak ada Python
   Playwright. Tidak ada framework lain.
2. **Satu konfigurasi**: `playwright.config.ts` (testDir `tests/`,
   global-setup skenario DB, workers=1). JANGAN membuat config kedua atau
   sistem testing duplikat — tambah file `.spec.ts` baru di `tests/`.
3. **DB test terisolasi & deterministik**: file sqlite sendiri per suite
   (pola `db/journey-<domain>.db`), dibuat via `prisma db push` + `scripts/seed.ts`.
   **JANGAN PERNAH** menyentuh `db/custom.db` (DB pengguna) atau reset data
   produksi. Jangan ubah `.env`.
4. **Locator semantik**: `getByRole`, `getByLabel`, `getByText` — bukan
   CSS/selector rapuh. Hindari `waitForTimeout` tanpa alasan; tunggu kondisi
   nyata (`toBeVisible`, `toHaveValue`, response API).
5. **Timeout realistis untuk server dev**: kompilasi route on-demand —
   first-assert boleh 45 dtk; selebihnya default Playwright.
6. Screenshot + trace otomatis tersimpan saat gagal (config sudah:
   `trace: retain-on-failure`, `screenshot: only-on-failure`,
   output `tests/.artifacts`).

## Perintah

```bash
# Semua test integration (startup + journey):
bun run test:startup:integration

# Suite perjalanan pengguna saja (positional filter, SATU config yang sama):
bunx playwright test -c playwright.config.ts tests/journeys-habits.spec.ts
bunx playwright test -c playwright.config.ts tests/journeys-finance.spec.ts

# Perf budget:
bun run test:startup:perf

# Sebelum menjalankan: hentikan `bun run dev` (konflik lock .next/dev),
# jalankan lagi setelah selesai.
```

## Definition of Done (pekerjaan UI/fitur/bugfix)

Semua harus benar-benar dijalankan, bukan diasumsikan:

1. `bun run lint` + `bun run typecheck` bersih.
2. Test journey/region yang relevan hijau (atau test baru ditambah bila
   belum tercakup).
3. **Verifikasi manual browser** pada 390px (mobile utama) dan 1440px:
   buka halaman, jalankan alur utamanya, screenshot, cek console error.
   "Compiles" ≠ "works".
4. `bun run audit:design` tanpa temuan high/medium BARU (baseline-aware).
5. Temuan apa pun yang belum teratasi: dokumentasikan — jangan
   disembunyikan, jangan dimatikan test-nya.

## Standar pengujian (ringkas)

**A. Fungsional** — navigasi antarlayar (bottom nav + overlay + hash), form
& validasi (inline `FieldError`/`SaveErrorBanner`), CRUD, persistensi
setelah reload (offline-cache + API), undo (toast "Urungkan"), command
palette (Ctrl/Cmd+K), pintasan keyboard, overlay history (tombol back
browser menutup overlay).

**B. State** — loading (skeleton), empty, success (stempel SavePop + teks
Caveat), error inline, retry (tombol "Coba Lagi"), offline (banner + cache),
partial failure (layar tetap tampil), pemulihan pasca-online.

**C. Responsive** — 320, 360, 390, 768, 1024, 1440. Tanpa overflow
horizontal; bottom-nav tetap terlihat; konten center `max-w-[512px]` di
lebar layar besar.

**D. Theme** — terang DAN gelap untuk perubahan visual (token, kontras,
ilustrasi ikut mode).

**E. Kesehatan browser** — 0 uncaught `pageerror`, 0 console error baru,
interaksi tidak putus, tanpa horizontal overflow, tanpa text clipping,
accessible name pada semua kontrol, keyboard focus terlihat.

Detail pola kode (boot server, seed DB, navigasi hash, tema, console
capture, matrix responsif): baca
[references/playwright-patterns.md](references/playwright-patterns.md)
SAAT akan menulis/mengubah test — jangan hafalan.

## Peta coverage journey (tests/journeys-*.spec.ts)

| Domain | File | Yang dibuktikan |
|---|---|---|
| Kebiasaan | `journeys-habits.spec.ts` | buat habit → tampil di taman → tandai selesai → streak terbentuk → persist setelah reload |
| Bugar | `journeys-fitness.spec.ts` | simpan latihan kardio → ringkasan pekan bertambah → persist; check-in harian tersimpan |
| Keuangan | `journeys-finance.spec.ts` | catat transaksi → saldo berubah → hapus → undo → saldo kembali |
| Jurnal | `journeys-journal.spec.ts` | tulis → edit → hapus catatan; mood & folder |
| Statistik | `journeys-stats.spec.ts` | agregat layar sesuai data sumber (hitung ulang dari payload API) |
| Profil | `journeys-profile.spec.ts` | ganti tema gelap/terang tersimpan; ekspor cadangan JSON valid |

Kebiasaan baru yang belum tercakup → tambah baris di tabel ini + test.
Regresi yang diperbaiki → tambahkan test yang gagal sebelum fix, hijau
sesudahnya (komentar `// regresi: <temuan>`).

## Anti-pattern (jangan lakukan)

- Test yang hanya `expect(res.status()).toBe(200)` untuk fitur UI — pengguna
  tidak melihat status code.
- Selector `div > div:nth-child(3)` — rapuh terhadap refactor markup.
- `page.waitForTimeout(5000)` untuk menunggu data — tunggu elemen/response.
- Menjalankan test dengan DB pengguna karena "yaudah".
- Menandai test `test.skip` supaya hijau — jika gagal: perbaiki atau
  dokumentasikan blocker.
- Klaim "sudah teruji" tanpa output eksekusi nyata di sesi ini.
