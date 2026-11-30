# Rutina 3.0 — Design Intelligence Integration Report (Phase 10)

Tanggal: 30 Nov 2026 · Branch: `feat/design-intelligence-integration` (dari main @ 58d6ac3) · PR ke `main`

---

## 1. INSTALLED SKILLS

| Skill | Versi | Upstream commit | Lisensi | Lokasi | Status |
|---|---|---|---|---|---|
| Impeccable | 4.12.0 (engine 0.1.32) | `89dd7ea1627fa5a68fc528212293fa9e46ee8972` | Apache-2.0 (LICENSE disalin) | `.claude/skills/impeccable/` | Callable & terverifikasi |
| UI/UX Pro Max | 2.15.0 | `968fb3156775cd86f2b2be8652fa25971b9ecacd` | MIT (LICENSE disalin) | `.claude/skills/ui-ux-pro-max/` | Callable & terverifikasi |

- Harness yang didukung: install via metode resmi masing-masing (impeccable CLI
  `--scope=project --providers=claude`; ui-ux-pro-max-cli `init --ai claude`).
  Harness ZCode tidak punya template resmi di CLI UUPM 2.15.0 → dipakai layout
  project-local Claude (`.claude/skills/`) yang disebut di brief dan dibaca semua agent.
- **Hook**: aktif (`.claude/settings.json` — SessionStart / PostToolUse Edit|Write /
  Stop menjalankan detektor dari project dir; review manifest: read-only scan,
  tanpa ekspansi permission; konfigurasi personal di-ignore).
- **Detektor**: terverifikasi — fixture slop menghasilkan 6 temuan (gradient-text,
  dark-glow, cramped-padding, ai-color-palette, dst.); tree Rutina: 0 hard, 0 advisory
  (setelah perbaikan P2#1).
- **Bukti callable**: UUPM `search.py "..." --stack nextjs` mengembalikan baris
  guideline nyata (dipakai di Phase 3); impeccable detect/context/detect --json
  dijalankan di seluruh Phase 4–9. Provenance versi: `UPSTREAM.md` di masing-masing
  folder skill (versi, commit, metode install, prosedur update).
- Keluarga skill resmi lain yang dibundel CLI UUPM (banner-design, brand, design,
  design-system, slides, ui-styling) ikut ter-install sebagai bagian install resmi.

## 2. DESIGN SYSTEM

- `PRODUCT.md` (root) — product truth saja: personal single-user, Operate mode,
  7 layar, route handlers, Asia/Jakarta, PWA. Tanpa users/testimonial/angka buatan.
- `DESIGN.md` (root) — format spesifikasi DESIGN.md resmi (frontmatter token
  machine-readable + 8 section kanonik). Token = cerminan 1:1 dari
  `src/app/globals.css` (light + dark, chart ramp, tone modul 3-tier, shadow,
  motion, radius) + type ramp NYATA hasil inventaris kode (11px micro floor,
  12/14/16/18/20/24/30, 2 fluid clamp hero). Tidak ada token baru yang dikarang.
- Integrasi `docs/DESIGN.md`: §0 baru mendeklarasikan sistem 3 dokumen
  (globals.css = sumber kebenaran; root DESIGN.md = mirror machine-readable;
  docs/DESIGN.md = hukum implementasi). Aturan: token berubah hanya di
  globals.css, mirror disinkronkan di commit yang sama; dilarang design system paralel ketiga.
- CLAUDE.md: bagian "Design skills terpasang" — cara memanggil kedua skill,
  craft-floor sebelum edit UI, kebijakan konflik (keputusan Rutina menang,
  konflik didokumentasikan), loop desain 6 langkah + audit wajib.

## 3. BASELINE AUDIT

Laporan lengkap: `docs/audit-2026-11-30-baseline.md`. Dua assessment independen
(visual critique di 46 screenshot nyata; detektor + heuristik 6 viewport + probe DOM/a11y).

| Prioritas | Jumlah | Item |
|---|---|---|
| P0 | 0 | — |
| P1 | 0 | — |
| P2 | 2 | off-ramp `text-[10px]` (quick-search-sheet); risiko silent bracket-corruption oleh toolchain (guard ditambahkan) |
| P3 | 2 | klaster truncation label (mayoritas keputusan terdokumentasi di kode — keep); whitespace tile ring Beranda (keep) |

Bukti: `design-evidence-baseline/` + `design-evidence-after/` (generated locally,
tidak di-commit — brief melarang commit screenshot sementara; regenerasi via
`node scripts/capture-screens.mjs`). Pelajaran penting terdokumentasi: audit
pertama salah sasaran (dev server lain memegang port 3000) — kini CI memverifikasi
identitas server (`<title>` Rutina) sebelum mengaudit.

## 4. IMPLEMENTATION

Perubahan file (semua di branch, lihat commit terpisah):

1. `src/components/rutina/sheets/quick-search-sheet.tsx` — badge "arsip"
   `text-[10px]` → `text-[11px]` (floor ramp; konsisten 28 pemakaian lain).
2. `scripts/design-audit.mjs` — static bracket-integrity scan (step 0), flag
   `--baseline`/`--write-baseline`, integritas masuk report.md/json, temuan
   korupsi = HIGH + exit 2.
3. `scripts/detector-gate.mjs` (baru) — gate detektor untuk CI (hard ≠ advisory).
4. `scripts/sarif-adapter.mjs` (baru) — gabungan SARIF 2.1.0 (audit + detektor).
5. `design-audit-baseline.json` (baru) — baseline committed (0 temuan).
6. `eslint.config.mjs` — perbaikan lint yang sudah rusak di main (plugin
   react-hooks tidak teregistrasi oleh eslint-config-next 16) + ignore vendor `.claude/**`.
7. `docs/DESIGN.md` — §0 sistem dokumen, §4 audit/CI baru (gate rules, baseline
   policy, komando), §6 backlog (item 10px ditandai selesai).
8. `CLAUDE.md`, `PRODUCT.md`, `DESIGN.md` — konteks agent (lihat §2).
9. `scripts/capture-screens.mjs`, `scripts/probe-dom.mjs`, `scripts/probe-a11y.mjs`
   (baru) — alat bukti visual & verifikasi numerik a11y.
10. `.claude/` — kedua skill ter-install + LICENSE + UPSTREAM.md + settings.json hooks.
11. `.github/workflows/design-review.yml` — **dikirim sebagai patch**
    `docs/ci/design-review-workflow-upgrade.patch` (PAT repo-scope tidak boleh
    mengubah workflow files; apply + push oleh maintainer, lihat §6).

Alasan UX setiap perubahan utama ada di pesan commit masing-masing; tidak ada
perubahan visual kecuali badge 11px (dan itu menyamarkan inkonsistensi ramp,
bukan restyle).

## 5. VERIFICATION

| Check | Hasil |
|---|---|
| `bun run lint` | 0 error, 0 warning (setelah perbaikan konfigurasi) |
| `bun run typecheck` | bersih |
| `bun run build` | sukses (standalone; semua route OK) |
| `bun run test:startup` | 27/28 lulus; 1 gagal = **pre-existing di main** (terverifikasi identik di worktree main 58d6ac3 — perf C flaky/timing di dev) |
| `bun run audit:design` | 0 high · 0 medium · 0 low · 0 console error · bracket 19 sehat / 0 korup |
| Impeccable detector | 0 hard · 0 advisory di `src/` |
| Probe a11y (7 layar) | tepat 1 `<h1>` per layar; 0 ikon tanpa nama; 0 input tanpa label; fokus terlihat 100% kontrol nyata; ESC menutup sheet |
| Visual regression | 102 screenshot AFTER (7 layar × 6 viewport × 2 tema + interaksi) vs 46 baseline — render konsisten, tanpa console error, dark/light setia token |

## 6. CI

- Satu workflow (`design-review.yml`) — TIDAK ada duplikasi. Dalam PR: 2 gate
  BLOCKING (heuristik baseline-aware; detektor hard-findings) + reporting
  (SARIF ke code scanning — `continue-on-error` hanya di step upload opsional
  ini; artifact report/screenshot/detect.json selalu di-upload).
- Gate rules: temuan BARU high/medium → gagal; temuan historis → diabsorpsi
  baseline committed (0 temuan saat ini); baseline hanya diperbarui dengan alasan
  terdokumentasi. Detektor: advisory tidak pernah gagal.
- **Catatan delivery workflow YAML**: token GitHub ber-scope `repo` saja ditolak
  GitHub saat push file `.github/workflows/*` (butuh scope `workflow`). Seluruh
  tooling gate sudah ter-push dan berfungsi; YAML workflow terbaru dikirim sebagai
  patch siap-apply: `docs/ci/design-review-workflow-upgrade.patch`
  (`git apply docs/ci/design-review-workflow-upgrade.patch && git push`) oleh
  maintainer atau setelah rotasi PAT dengan scope workflow.
- SARIF: `scripts/sarif-adapter.mjs` menghasilkan `report.sarif.json` (0 results
  pada state bersih; teruji).

## 7. REMAINING BACKLOG

Dari docs/DESIGN.md §6 (tidak disentuh, tetap terbuka — bukan temuan baru):

1. ux#55 — validasi inline per-field (`aria-invalid` + `aria-describedby`) di 6 sheet.
2. ux#138 — jalur error simpan inline persisten (bukan hanya toast).
3. ux#56 — validasi on-blur field numerik.
4. ux#134 — hindari pre-disable submit; pesan saat klik.
5. ux#4/app-interface#9 — sheet & dialog masuk history stack (pushState per sheet).
6. ux#52/nextjs#38 — analisis ukuran bundle (@next/bundle-analyzer).
7. nextjs#51 — CSP nonce per-request via middleware.
8. (baru, kecil) perf test C flaky di dev — timing `waitUntil` sekunder; perlu
   stabilisasi terpisah di domain perf (bukan brief ini).

Risiko tidak dikerjakan: tidak ada dari temuan brief; seluruh temuan audit
baseline P0–P2 selesai. P3 keep-decisions terdokumentasi (truncation & whitespace).

## 8. PULL REQUEST

- Branch: `feat/design-intelligence-integration` → `main` (PR terbuka, tidak di-merge
  tanpa persetujuan).
- Commit bertahap (push per Phase):
  1. `ffb94a8` — install kedua skill resmi + LICENSE + UPSTREAM.md + hooks
  2. `5cb5f67` — PRODUCT.md + root DESIGN.md + CLAUDE.md + docs/DESIGN.md §0
  3. `99cfb7c` — 11 pencarian UUPM intent-based + SUMMARY.md (6 konflik terdokumentasi)
  4. `1b0301e` — perbaikan P2 + guard integritas + lint repair + alat bukti
  5. `d9df4b7` — tooling CI gates + baseline committed + SARIF + patch workflow

## Definition of Done — checklist

- [x] Kedua skill benar-benar ter-install (bukan ringkasan buatan) & callable
- [x] Agent bisa cari panduan UX per intent (UUPM search.py)
- [x] Agent mengikuti design system Rutina (PRODUCT/DESIGN/docs §0 + CLAUDE.md)
- [x] critique & audit dijalankan (dua assessment, temuan P0–P3)
- [x] Deteksi otomatis (detector + hook + CI gate + baseline)
- [x] Implementasi solusi (P2 selesai; P3 keep-decisions terdokumentasi)
- [x] Verifikasi di browser (102 screenshot + probe DOM/a11y + suite test)
- [x] Regresi dicegah via CI (2 gate + baseline + SARIF)
- [x] Aplikasi TETAP Rutina 3.0 — Field Notes utuh; tanpa redesign; token tak berubah
