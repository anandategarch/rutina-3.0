# Audit Integrasi Metodologi Agent Skills (Anthropic)

Tanggal: 2026-12-02 · Basis: `main` @ `1244d54`
Metode: verifikasi langsung terhadap file aktual (bukan asumsi dokumentasi),
mengadaptasi disiplin audit dari `anthropics/skills` (webapp-testing,
skill-creator, frontend-design) TANPA mengimpor repo tersebut mentah-mentah.

## 1. Executive summary

Rutina 3.0 punya fondasi engineering yang kuat dan sudah terverifikasi:
startup test 16 skenario (5 kondisi database + kegagalan jaringan + offline
cache + CORS + viewport), perf budget cold/warm, visual regression, design
audit heuristik 6 viewport dengan dukungan baseline, detektor impeccable
dengan hook aktif, dan layer produksi (idempotency, retry, offline cache).

Namun ada **tiga lubang nyata** yang membuat klaim "teruji" tidak sepenuhnya
benar:

1. **CI startup TIDAK ADA.** README (baris 121) menyebut workflow
   `.github/workflows/startup-tests.yml` — file itu tidak pernah ada di
   branch aktif. 16 skenario startup hanya berjalan lokal, tidak menjaga
   regresi di PR.
2. **CI design gate NON-BLOCKING.** `design-review.yml` memakai
   `continue-on-error: true` pada langkah audit, tidak memakai
   `--baseline` (padahal `design-audit.mjs` mendukungnya dan baseline
   `design-audit-baseline.json` sudah committed), dan tidak menjalankan
   detector gate (`scripts/detector-gate.mjs`) — bertentangan dengan
   docs/DESIGN.md §"CI" yang mendokumentasikan 2 gate BLOCKING.
3. **Tidak ada test perjalanan pengguna (user journey).** 16 skenario
   startup menguji kondisi boot/error/loading — TIDAK ADA yang menguji
   alur nyata: membuat habit, mencatat latihan, transaksi + undo, CRUD
   jurnal, akurasi statistik, tema + backup/restore.

Ketiganya diperbaiki di fase implementasi (lihat
`docs/anthropic-skills-integration-report.md`).

## 2. Existing capabilities (terverifikasi terhadap kode)

| Kemampuan | Bukti file | Status |
|---|---|---|
| Startup integration 16 skenario (DB normal/kosong/drift/tidak terjangkau, partial failure, offline cache, CORS Origin:null, viewport 390/768/1440) | `tests/startup.spec.ts` (255 baris, 4 describe) | AKTIF lokal |
| Perf budget first-usable-home cold/warm + sequencing request + skeleton | `tests/startup-perf.spec.ts` (374 baris; auto prod bila build ada) | AKTIF lokal |
| Visual regression: aksen editorial, stempel piala, overflow 320px, tema ganda | `tests/visual-system.spec.ts` | AKTIF lokal |
| Text clipping 6 layar × tema × viewport | `tests/text-clipping.spec.ts` | AKTIF lokal |
| Daily Focus Hero state (empty/in-progress/completed) | `tests/daily-focus-hero.spec.ts` | AKTIF lokal |
| Infra test: server per-skenario (dev/prod standalone), DB terisolasi per file sqlite, log ke `/tmp` | `tests/server-helper.ts`, `tests/global-setup.ts` | SOLID |
| Design audit heuristik: overflow, alt, tap-target 44px, focus-visible, accessible name, heading, meta, kontras AA (proksimasi), console error, bracket-integrity; `--baseline` gate exit 2 untuk temuan high/medium BARU | `scripts/design-audit.mjs` (343 baris) | AKTIF lokal |
| Baseline committed | `design-audit-baseline.json` | ADA, tidak dipakai CI |
| Detector gate impeccable (hard > 0 → gagal) | `scripts/detector-gate.mjs` | ADA, tidak dipakai CI |
| SARIF adapter untuk code scanning | `scripts/sarif-adapter.mjs` | ADA, tidak dipakai CI |
| Hook impeccable (SessionStart/PostToolUse/Stop) | `.claude/settings.json` | AKTIF |
| Skill desain resmi: impeccable 4.12.0 + ui-ux-pro-max 2.15.0 + humanizer 4.0.0 | `.claude/skills/*` + `UPSTREAM.md` | TERPASANG, diwajibkan CLAUDE.md |
| Layer produksi: idempotency `x-rutina-key` + LRU replay, retry transport, offline cache, observability RUTINA-OBS | `src/lib/rutina/idempotency.ts`, `api.ts`, `offline-cache.ts`, `obs.ts` | AKTIF |

## 3. Missing capabilities

1. **User journey tests** — 6 domain wajib (Kebiasaan/Bugar/Keuangan+undo/
   Jurnal CRUD/Statistik agregat/Profil tema+backup-restore) tidak ada
   satu pun. Semua test existing menguji kondisi sistem, bukan alur
   pengguna end-to-end.
2. **Skill browser QA** — tidak ada skill yang memberi agent metodologi
   pengujian nyata lewat browser (kapan wajib, standar apa, cara
   menulis/jalankan test, kapan pekerjaan boleh dinyatakan selesai).
   Adaptasi `anthropics/skills/webapp-testing` dibutuhkan.
3. **Skill manajemen siklus hidup skill** — tidak ada mekanisme mengevaluasi
   kualitas skill yang dipakai/dibuat (adaptasi `skill-creator` + struktur
   `evals/evals.json`).
4. **CI startup workflow** — `startup-tests.yml` tidak ada (README bohong).
5. **CI design gate** — non-blocking, tanpa baseline, tanpa detector gate,
   tanpa SARIF (docs/DESIGN.md menjanjikan semuanya).
6. **Workflow desain eksplisit 9 fase** — CLAUDE.md punya design loop 6
   langkah; metodologi `frontend-design` Anthropic (tujuan → identitas →
   konsep → cek DESIGN.md → bangun → screenshot → kritik → perbaiki →
   audit regresi) memperkaya tanpa menduplikasi.

## 4. Duplication dan konflik

| Temuan | Bukti | Risiko |
|---|---|---|
| 5 skill desain generik (banner-design, brand, design, design-system, slides, ui-styling) menumpuk dengan skill resmi | `.claude/skills/*` — tidak satu pun dirujuk CLAUDE.md untuk kerja UI Rutina; skill generik `design` malah me-routing ke banner/CIP/slides | Agent bisa salah memilih skill untuk app mobile; tidak dihapus (di luar scope), hanya didokumentasikan sebagai TIDAK untuk Rutina |
| CLAUDE.md masih menyebut `framer-motion` | CLAUDE.md baris 8 & 96; package.json sudah `motion` (migrasi commit `2509ace`) | Dokumentasi menyesatkan agent baru — akan diperbaiki |
| README menyebut CI startup yang tidak ada | README baris 121 vs `ls .github/workflows/` = hanya design-review.yml | Klaim CI palsu — akan diperbaiki |
| docs/DESIGN.md mendokumentasikan 2 gate BLOCKING; workflow nyata `continue-on-error: true` | docs/DESIGN.md §CI vs design-review.yml baris 47 | Kebijakan vs implementasi tidak konsisten — akan diselaraskan ke KEBIJAKAN (gate aktif) |
| Konfigurasi Playwright kedua tidak ada (baik) | hanya `playwright.config.ts` | Aman — skill baru tidak boleh membuat config kedua |

## 5. Recommended improvements (prioritas)

- **P0-1** Buat `.github/workflows/startup-tests.yml` (bun + chromium,
  DB sqlite khusus CI, jalankan `test:startup:integration`, artifact
  report/trace). Jangan pakai DB produksi.
- **P0-2** Perbaiki `design-review.yml`: pakai `--baseline
  design-audit-baseline.json`, tambah detector gate, HAPUS
  `continue-on-error`, upload SARIF + artifact. Sesuai docs/DESIGN.md.
- **P0-3** Skill `.claude/skills/rutina-browser-qa/` + 6 journey test
  (Playwright TS, locator semantik, DB terisolasi, tanpa config kedua).
- **P0-4** Perbaiki CLAUDE.md: `motion` (bukan framer-motion) + bagian
  skill baru (integrasi, kapan dipakai, urutan QA).
- **P1-1** Skill `.claude/skills/rutina-skill-lab/` (siklus hidup skill +
  evals/evals.json per skill).
- **P1-2** Perkaya workflow desain dengan 9 fase frontend-design sebagai
  referensi kecil di skill existing (tanpa duplikasi aturan).
- **P2** Dokumentasikan skill generik yang tidak relevan untuk Rutina.
- **P3** uji manual tombol Back Android/PWA (backlog lama, butuh perangkat
  asli — di luar kemampuan lingkungan ini).

## 6. Kualitas implementasi existing (loading/error/retry/offline/navigasi)

- **Loading**: skeleton `screen-skeleton.tsx` + shimmer; perf test
  memverifikasi skeleton tampil saat home tertunda (startup-perf I).
  BAIK.
- **Error**: state error per layar dengan tombol coba lagi
  (`load-error-state.tsx`), galat simpan inline `SaveErrorBanner`,
  galat impor/reset kini inline (commit `1244d54`). BAIK.
- **Retry**: mutation retry transport [1200,3000]ms + `waitForApi` di
  test + retry UI per tab. BAIK.
- **Offline**: banner + offline-cache; test skenario #11 memverifikasi
  cache tetap tampil saat API mati. BAIK.
- **Navigasi**: hash-sync + popstate + overlay history stack; test
  startup #13 memverifikasi seluruh tab + overlay. BAIK.

## 7. Implementation plan (urutan eksekusi)

1. Skill rutina-browser-qa (SKILL.md + referensi pola Playwright).
2. Journey tests: `tests/journeys-habits.spec.ts`, `tests/journeys-finance.spec.ts`,
   `tests/journeys-journal.spec.ts`, `tests/journeys-fitness.spec.ts`,
   `tests/journeys-stats.spec.ts`, `tests/journeys-profile.spec.ts`
   (DB journey sendiri per file, boot via `server-helper.ts`, satu config).
3. Skill rutina-skill-lab + `evals/evals.json` untuk kedua skill baru.
4. Referensi 9-fase desain (file kecil di dalam skill rutina-browser-qa?
   TIDAK — desain = domain skill desain; buat `docs/DESIGN-WORKFLOW.md`
   ringkas yang CLAUDE.md rujuk, satu sumber kebenaran).
5. CI: startup-tests.yml baru + design-review.yml diperbaiki.
6. CLAUDE.md + README diselaraskan.
7. Verifikasi penuh + laporan akhir.

## 8. Acceptance criteria

- [ ] `bun run test:startup:integration` hijau TERMASUK 6 journey baru.
- [ ] `startup-tests.yml` ada dan menjalankan integration suite di CI.
- [ ] `design-review.yml`: audit baseline-aware blocking + detector gate.
- [ ] CLAUDE.md menyebut motion, skill baru, dan urutan QA.
- [ ] Lint + typecheck hijau; `bun run build` berhasil.
- [ ] `bun run audit:design` tidak menambah temuan high/medium baru.
- [ ] Laporan akhir `docs/anthropic-skills-integration-report.md` dengan
      status PASS/FAIL/BLOCKED/NOT RUN per tugas.
- [ ] Semua sistem existing tetap berjalan (dev server, 7 layar, DB user
      tidak tersentuh).
