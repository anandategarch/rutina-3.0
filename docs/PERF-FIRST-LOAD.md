# PERF — First Load Cold Start (perf/critical-first-load)

Laporan forensik + perbaikan performa pembukaan pertama Rutina 3.0.
Branch: `perf/critical-first-load` (basis `main` @ `06fa9dd`).

## 1. Gejala

Loading terlalu lama saat first visit, terasa parah setelah server cold start;
setelah terbuka, pengalaman normal. Data dimuat dari Turso.

## 2. Penyebab yang TERBUKTI (diukur, bukan ditebak)

### Bukti produksi (https://rutina-30.vercel.app, DB Turso, commit 06fa9dd)

| Ukuran | Sebelum | Catatan |
|---|---|---|
| `/api/health` cold | 4.88 dtk | cold start function serverless |
| `/api/health` warm | 0.6–0.85 dtk | hanya 2 query (SELECT 1 + sqlite_master) |
| `/api/home` cold | **9.77 dtk** | TTFB == total → seluruhnya server-side |
| `/api/home` warm | **2.86–3.11 dtk** | SETIAP request, bukan cuma cold |
| Browser first visit: greeting terlihat | p50 5.44 dtk / p95 11.45 dtk | 3 run Chrome bersih |
| JS first load | 334 KB (15 chunk) | |
| Request API saat startup | 5 sekaligus (burst) | home+stats+budgets+goals+habits |

### Akar masalah 1 — schema-ensure membayar 35 round-trip pada DB yang SEMPAT sehat

Log Prisma (dev, DB sehat, cold request `/api/home`): **58 query**. Rinciannya:

- 1× `SELECT sqlite_master` (verifikasi tabel)
- 18× `PRAGMA table_info` BERURUTAN (semua tabel ada!)
- 16× `CREATE INDEX IF NOT EXISTS` BERURUTAN (semua indeks sudah ada!)
- 1× `PRAGMA journal_mode=WAL`
- 1× `INSERT Profile` (mencoba insert tiap instance baru, P2002 = "sudah ada")
- 4× cek katalog (COUNT quote/food/achievement + findMany Exercise 1000 baris)
- 16× query data aktual

→ 35+ round-trip SEKUENSIAL murni overhead pada DB sehat. Di Turso produksi
(latensi terukur ±75 ms/query dari health `latencyMs` 153 ms / 2 query):
**±2.6–2.8 detik overhead murni per instance server baru** — cocok dengan
selisih `/api/home` warm (2.9 dtk) vs `/api/health` warm (0.6 dtk).

### Akar masalah 2 — burst 5 request API serentak saat first visit

`home-screen.tsx` menembakkan home+stats+budgets+goals sekaligus (plus habits
prefetch menyusul). Pada cold start, SEMUA route membayar ensureBootData +
cold start function — 5 function serverless menyala bersamaan saling
memperlambat jalur kritis Beranda.

### Akar masalah 3 — race P2021 (turunan): self-heal berjalan PARALEL dengan query yang membutuhkan tabel

`getProfile()` memicu `ensureBootData` (termasuk self-heal DDL) DI DALAM
`Promise.all` bersama `habit.findMany` dll. Pada DB ber-drift, query data
berjalan terhadap tabel yang belum selesai dibuat → request pertama 500
(intermiten; polling test menyembunyikannya).

## 3. Perbaikan

### Fase 2 — `src/lib/rutina/schema-ensure.ts` (rewrite)

- **FAST-PATH SATU QUERY**: `SELECT type, name, sql FROM sqlite_master`
  membaca seluruh tabel + indeks + teks DDL dalam 1 round-trip; kolom aktual
  di-parse dari teks DDL tersimpan (SQLite memutakhirkan teks itu saat
  `ALTER TABLE ADD COLUMN`; fallback `PRAGMA table_info` per-tabel bila format
  tak terbaca). Verifikasi membedakan tabel/kolom/indeks yang hilang —
  **tidak ada penanda "versi" yang bisa basi/bohong**.
- DDL hanya untuk yang BENAR-BENAR hilang (tabel → kolom → indeks), lalu
  verifikasi ulang yang jujur (`schema-heal:repaired` / `schema-heal:remaining`).
- DB sehat = **1 query** per proses (memo selamanya). Self-heal drift P2021
  tetap utuh (test skenario 3 hijau).
- Provisioning normal tetap tersedia di tahap deploy: `bun run db:sync`
  (scripts/turso-sync.ts — batch atomik, aditif, drift-aware).

### Fase 3 — `src/lib/rutina/boot.ts` (dipisah per tanggung jawab)

- `ensureSchemaReady()` — gerbang schema (fast-path) WAJIB sebelum query tabel.
- `getProfile()` — baca profil; create-if-missing race-safe (bukan blind INSERT
  tiap instance); gagal → fallback `DEFAULT_PROFILE` jujur.
- Katalog quote/food/achievement/exercise → **LAZY di route pemiliknya**
  (`/api/quote`, `/api/food-items`, `/api/stats`, `/api/exercises`), sekali per
  proses (memo `once()`), fault-isolated. Quote juga ikut blok sekunder
  `/api/home` (best-effort, tidak memblokir data utama).
- `ensureExerciseCatalog` kini COUNT dulu (bukan findMany 1000 baris).

### Fase 4 — `src/app/api/home/route.ts`

- `await ensureSchemaReady()` SEBELUM blok query utama → race P2021 tertutup;
  request PERTAMA pada DB drift langsung 200 (dulu 500 sekali).
- `transaction.findMany` select 4 kolom yang dipakai (type/amount/date/category).
- Katalog kutipan lazy di blok sekunder `Promise.allSettled` (best-effort).

### Fase 5 — `home-screen.tsx`

- stats/budgets/goals `enabled: homeSuccess` — ditembakkan SETELAH home settle.
- Urutan terukur: home → greeting tampil → stats/budgets/goals → habits (idle).
- Tetap dedup React Query (queryKey dibagi lintas layar), staleTime 15 dtk.

### Fase 6 — `app-shell.tsx`

- Beranda tetap statis (prioritas bundle). Bugar/Keuangan/Kebiasaan →
  `next/dynamic` + `ScreenSkeleton` (anti layout-shift). Zustand/sheet/drawer
  tidak berubah; navigasi tab tetap responsif (test navigasi hijau).

### Fase 7 — Loading UX

State tetap: skeleton awal → konten (fresh/cached + banner basi) → partial
(kartu sekunder "—"/retry inline, tidak menutup Beranda) → offline (cache
localStorage) → recoverable (LoadErrorState auto-retry terbatas) → fatal.
Tidak ada retry tanpa batas; tidak ada angka palsu (nilai tak ada = "—").

## 4. Hasil pengukuran

### Operasi database per cold `/api/home` (dev, DB sehat)

| | Sebelum | Sesudah |
|---|---|---|
| Total query | 58 | **19** (1 schema + 1 WAL + 1 katalog + 16 data) |
| Overhead verifikasi/DDL | 35 (18 PRAGMA + 16 CREATE INDEX + 1) | **1** (sqlite_master) |
| Tulis pada instance baru | 1 INSERT profil (selalu) | 0 (read dulu) |

### Runtime produksi lokal (standalone, SQLite, browser bersih)

| Ukuran | Sebelum | Sesudah |
|---|---|---|
| First usable home (greeting) p50 | 365 ms | **315 ms** |
| `/api/home` warm p50 | 63 ms | 29 ms |
| JS first load | 332 KB | **263 KB (−21%)** |

### Test performa (Playwright, mode prod, budget: cold ≤ 5 dtk / warm ≤ 3 dtk p50)

| Skenario | p50 | Budget | Status |
|---|---|---|---|
| A cold first visit | 579 ms | 5000 ms | ✓ |
| B warm visit | 510 ms | 3000 ms | ✓ |
| C urutan request (home dulu) | — | urutan benar | ✓ |
| D DB kosong | 488 ms | 5000 ms | ✓ |
| E drift + self-heal | 527 ms (req #1 = 200) | 5000 ms | ✓ |
| F jalur adapter Turso cold | 529 ms | 5000 ms | ✓ |
| G jalur adapter Turso warm | 513 ms | 3000 ms | ✓ |
| H stats lambat 4 dtk | 613 ms (home tak terganggu) | 3000 ms | ✓ |
| I home lambat 3 dtk | skeleton → konten | tanpa loading abadi | ✓ |
| K chunk JS lambat 2 dtk | 2957 ms | 7000 ms | ✓ |
| J API putus semua | state error terbatas | tombol retry | ✓ |

Seluruh 16 test integrasi lama tetap hijau (tidak ada yang dihapus/dilonggarkan).

### Proyeksi Turso produksi (jujur: belum dideploy saat laporan ini)

Dihitung dari pengukuran produksi sebelum (2.86 dtk warm; ±75 ms/query) dan
pengurangan 39 round-trip sekuensial: `/api/home` warm diperkirakan
**±0.6–0.9 dtk** dan cold (function start + ~20 query) turun proporsional dari
9.77 dtk. Angka final diverifikasi ulang setelah PR merge + deploy Vercel
(langkah verifikasi: 5× `curl -w` /api/home + /api/health, browser bersih 3×,
lihat `scripts/perf-measure.mjs --url https://rutina-30.vercel.app`).

## 5. Jaminan yang tetap

- Tidak ada drop tabel / reset / hapus data; DDL murni aditif-idempoten.
- Self-heal drift (insiden P2021) tetap + test regresinya.
- Offline cache, CORS fix, CSP, guard destruktif: tidak disentuh.
- Semantik streak/XP/tanggal WIB/riwayat/rekap: tidak berubah (semantik query
  identik — hanya jumlah kolom `select` transaction yang dipersempit ke kolom
  yang memang dipakai agregasi Beranda).
- Prisma + Turso, Next.js App Router: tetap.

## 6. Cara mengukur ulang

```bash
bun run build
bun run test:startup              # 16 integrasi + 12 performa (auto prod bila ada build)
RUTINA_PERF_SERVER=prod bun run test:startup:perf
node scripts/perf-measure.mjs --url http://127.0.0.1:3000 --runs 5 --cold   # browser-level
node scripts/perf-measure.mjs --url https://rutina-30.vercel.app --runs 3 --cold
```

CI: workflow `startup-performance` (lint → typecheck → build → 16 test integrasi
(dev) → 12 test performa (prod) → upload trace saat gagal). Salinan workflow ada
di `docs/ci/startup-performance.yml` — pasang dengan menyalinnya ke
`.github/workflows/startup-performance.yml` via GitHub web UI (token push lokal
tidak memiliki scope `workflow`; file yang di-commit lewat UI tidak terkena
batasan tersebut).
