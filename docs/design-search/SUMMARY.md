# UI/UX Pro Max — Hasil Pencarian Tervalidasi (Phase 3)

Semua hasil diperoleh via `scripts/search.py` (intent-based, bukan membaca CSV
utuh). Tanggal: 30 Nov 2026. File mentah: `docs/design-search/01..11-*.md`.
Peraturan dari `CLAUDE.md`: hasil adalah **panduan**, bukan perintah; konflik
dengan arsitektur Rutina → keputusan Rutina menang + dicatat di sini.

## Ringkasan pencarian

| # | Intent | Domain/Stack | File | Temuan relevan |
|---|---|---|---|---|
| 1 | Konteks produk | product | 01 | Rutina cocok profil "Personal Finance Tracker" + "Habit Tracker" + "Productivity Tool" |
| 2 | App shell/navigasi Next.js | stack: nextjs | 02 | App Router ✓ (sudah), next/link (SPA internal — N/A), PPR (N/A: force-dynamic SPA) |
| 3 | Aksesibilitas & keyboard | ux | 03 | Focus visible, skip-target, `aria-*`, ukuran font — sebagian besar sudah dipatuhi |
| 4 | Sentuh mobile | ux | 04 | 44px target, touch-action, safe-area — sudah dipatuhi (docs/DESIGN.md §2) |
| 5 | Form & validasi inline | ux | 05 | Error summary `role=alert`, validasi per-field `aria-invalid`+`aria-describedby`, error persisten |
| 6 | Onboarding & empty state | ux | 06 | Empty state konstruktif (arahkan aksi pertama) |
| 7 | Loading & error feedback | ux | 07 | Skeleton, retry yang jelas, jangan spinner-only |
| 8 | React performance | react | 08 | dynamic imports ✓ (sudah), barrel imports (lucide-react — diterima: Turbopack tree-shakes ESM), conditional render + memoization |
| 9 | Chart (radar/heatmap/tren) | chart | 09 | Kontras seri, label langsung > legend, tooltip fallback |
| 10 | Tipografi | typography | 10 | Skala hierarki jelas; evaluasi font existing, bukan ganti font |
| 11 | Gaya (Field Notes vs katalog) | style | 11 | Katalog paling dekat: **Minimalism & Swiss Style** (active) |

## Konflik terdokumentasi (keputusan Rutina menang)

1. **Server Actions vs API route handlers** — `stacks/nextjs.csv` ("Use Server
   Actions for mutations", medium). Rutina sengaja SPA dengan route handlers
   (`CLAUDE.md`, README). → **Pertahankan route handlers.** Alasan: arsitektur
   single-route SPA, offline persistence layer, dan seluruh API layer sudah
   dibangun di atas handler; migrasi = risiko tanpa manfaat UX.
2. **Rekomendasi gaya generik vs Field Notes** — katalog menyarankan
   "Claymorphism + Vibrant" (habit tracker) dan "Glassmorphism + Dark OLED"
   (finance). Keduanya **ditolak**: Field Notes/Calm Editorial Utility adalah
   identitas committed (docs/DESIGN.md §1). Kecocokan terdekat di katalog justru
   "Minimalism & Swiss Style" — checklist-nya (grid jelas, hierarki tipografi,
   tanpa dekorasi tak perlu, kontras terukur, responsif) sudah selaras dengan
   Rutina dan dipakai sebagai checkpoint tambahan, bukan pengganti.
3. **Pairing font #71 "Claymorphism Mobile"** — sudah diadopsi sejak awal
   (Nunito + DM Sans; tercatat di `src/app/layout.tsx`). Tidak ada penggantian
   font; evaluasi hierarchy: tetap Nunito(800) display / DM Sans body / Caveat
   aksen personal. Caveat hanya kutipan/aksen — sesuai disiplin.
4. **Larangan impeccable terhadap sparklines/progress rings/bento** — dibaca
   berkonteks: Rutina memakai progress ring & sparkline untuk data NYATA
   (ring progres misi Beranda, heatmap 90 hari, tren berat). `docs/DESIGN.md`
   §4b mengikat bento pada spesifikasi resmi skill (#39). → **Pertahankan**;
   yang dilarang adalah varian dekoratif tanpa data.
5. **PPR / Partial Prerendering** (nextjs.csv) — N/A: semua API `force-dynamic`
   dan halaman tunggal client-side; prerender tidak menyentuh data dinamis.
6. **Barrel imports** (react-performance, critical) — `lucide-react` diimpor
   via named imports. Turbopack/Next 16 tree-shake ESM barrel dengan benar dan
   ini pola standar Next; risiko ukuran bundle dijaga via dynamic imports layar.
   → Terima sebagai-is; pantau via audit ukuran (backlog ux#52).

## Rekomendasi yang DIADOPSI sebagai kerja (masuk Phase 4/6)

- **ux#55/138 (sudah di backlog §6 docs/DESIGN.md):** validasi inline per-field
  (`aria-invalid` + `aria-describedby`) di sheet — hasil pencarian #5
  mempertegas: error summary + inline error + pesan persisten, bukan toast-only.
- **Empty state konstruktif** (#6): setiap `EmptyState` menyebut aksi pertama
  (mis. "Tanam misi pertama") — diverifikasi saat audit layar.
- **Chart legibility** (#9): label langsung pada seri > legend terpisah; kontras
  seri vs latar — diverifikasi saat audit Statistik.
- **Conditional render + memo** (#8): cek daftar panjang (jurnal, transaksi)
  sudah pakai `content-visibility` (sudah) dan tidak ada re-render tak perlu.

## Penyimpanan hasil

Hasil mentah disimpan sebagai bukti (`docs/design-search/`). Hasil yang tidak
direlevansi/divalidasi TIDAK dipromosikan ke dokumen binding; hanya ringkasan
tervalidasi di file ini yang boleh dikutip keputusan.
