# Rutina 3.0 — Baseline Design Audit (Phase 4)
Tanggal: 30 Nov 2026 · Branch: `feat/design-intelligence-integration` · Basis: main @ 58d6ac3

## Metodologi

Dua assessment independen sesuai workflow Impeccable:

- **Assessment A — Visual/UX critique**: review screenshot nyata 7 layar ×
  2 tema × 2 viewport (360/390/1440) + drawer Tindakan Cepat + sheet transaksi.
  Bukti: `design-evidence-baseline/screenshots/` (46 file).
- **Assessment B — Deterministik**: 
  - Impeccable detector v4.12.0 (`impeccable detect src/`) — 62 rule deterministik.
  - Heuristik `bun run audit:design` — 6 viewport (360→1920).
  - Probe DOM/a11y (`scripts/probe-dom.mjs`, `scripts/probe-a11y.mjs`).

## Lingkungan pengukuran

Aplikasi dijalankan lokal (bun run dev, port 3000, DB seed demo 30 hari).
Catatan penting: audit pertama salah sasaran (port 3000 diisi scaffold sandbox
lain — ditandai oleh `/logo.svg` + 0 heading, tidak ada di source Rutina).
Audit diulang setelah dev server Rutina menguasai port 3000. Pelajaran: probe
selalu verifikasi `<title>` sebelum menilai.

## Temuan

### P0 — Broken interaction / accessibility blocker
Tidak ada. Bukti deterministik: 0 high (heuristik 6 viewport), 0 console error,
semua layar punya tepat 1 `<h1>`, semua tombol ikon punya accessible name,
semua input ter-label, Escape menutup sheet, horizontal overflow: tidak ada.

### P1 — Inconsistency / kontras / responsif
Tidak ada temuan baru. Kontras sudah tervalidasi 34/34 pasangan AA
(docs/DESIGN.md §1a); dark mode mengikuti token; fokus keyboard terlihat
pada 100% kontrol interaktif nyata (2 sample "gagal" = container Radix
tablist/scroll, bukan kontrol — false positive probe).

### P2 — Polish
1. **Off-ramp font size** — `src/components/rutina/sheets/quick-search-sheet.tsx:198`
   memakai `text-[10px]` (badge count). Di bawah floor 11px yang didokumentasikan
   di DESIGN.md ramp ("11px = floor teks fungsional"). Inkonsisten dengan 28
   pemakaian `text-[11px]` lain. Perbaikan: naikkan ke `text-[11px]`.
2. **Regresi guard bracket-arbitrary** — lingkungan toolchain di session ini
   terbukti bisa menghapus byte `[m` dari konten yang ditulis agent (ditemukan
   saat investigasi; file repo terverifikasi sehat 19/19 via scanner numerik).
   Risiko: edit agent di masa depan bisa merusak kelas `pt-[max(...)]`/`pb-[max(...)]`
   secara diam-diam (safe-area hilang, tak terlihat di viewport tanpa notch).
   Perbaikan: tambahkan check numerik di design-audit + CI.

### P3 — Detail visual
1. Klaster truncation label: "RATA-R…" (jurnal), "Pemasukan …/Pengeluaran…"
   (kartu keuangan), "Tonase beb…" (bugar), "rekor 3…" (chip streak beranda).
   Sebagian besar SUDAH diputuskan & didokumentasikan di kode sebagai tradeoff
   (mis. home-screen.tsx L446 "badge boleh menyusut + ellipsis"). Info
   diferensiasi tetap tersedia; ditinggalkan apa adanya (keputusan: keep).
2. Whitespace bento tile ring misi (Beranda) — komposisi bento normal, keep.

## Skor ringkas

| Area (brief §4 A–H) | Status |
|---|---|
| A. Beranda | Baik — bento konsisten; chip streak P3 (ellipsis, terdokumentasi) |
| B. Kebiasaan | Baik — ilustrasi garden, stage chips, milestone jelas |
| C. Bugar | Baik — ring konsentris data nyata; label hari P3 |
| D. Keuangan | Baik — hero vault solid, seri makna benar (clay negatif) |
| E. Jurnal | Baik — tone writer konsisten; label "Rata-rata" P3 |
| F. Statistik | Baik — radar berlabel langsung, ring gold = achievement |
| G. Profil | Baik — switch besar 44px, aksi destruktif terkonfirmasi |
| H. Global | Baik — nav pill motion, sheet sticky footer, dark mode token-setia |

## Kesimpulan

Tidak ada P0/P1. Kualitas baseline sudah tinggi (repo telah melewati beberapa
gelombang audit — tercatat di docs/DESIGN.md §6). Kerja Phase 6 yang WAJIB dan
nyata: (1) perbaikan P2 off-ramp 10px; (2) guard regresi bracket di CI;
(3) sinkronisasi dokumentasi ramp; selebihnya jangan dipaksakan — tambahan
"perbaikan" tanpa temuan nyata justru berisiko merusak identitas yang sudah
matang (aturan brief: jangan mengarang temuan demi audit panjang).
