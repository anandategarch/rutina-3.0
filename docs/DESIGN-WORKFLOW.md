# DESIGN-WORKFLOW — 9 fase kerja desain Rutina

Adaptasi metodologi `anthropics/skills` (frontend-design) DI ATAS tooling
Rutina yang sudah ada. Dokumen ini TIDAK menambah aturan desain baru —
semua aturan tetap di DESIGN.md (root), docs/DESIGN.md, dan token di
`src/app/globals.css` (satu-satunya sumber kebenaran token). Skill resmi
tetap impeccable + ui-ux-pro-max; pengujian browser via skill
`rutina-browser-qa`.

Karakter yang dijaga di setiap fase: **Field Notes — Calm Editorial
Utility** (paper hangat, teks ink, forest green sebagai warna aksi utama,
module tones hanya membawa makna, Nunito/DM Sans/Caveat sesuai perannya,
mobile-first, dark mode setara light, WCAG AA, target sentuh ≥44px).

Pakai urutan ini untuk fitur/komponen baru ATAU perubahan visual
signifikan. Perubahan kecil boleh melompat ke fase yang relevan, tapi
fase 6–9 tidak pernah boleh dilompati.

| # | Fase | Alat konkret di repo |
|---|---|---|
| 1 | **Tujuan & kebutuhan pengguna** — tulis 2–3 kalimat: masalah siapa, konteks pemakaian (ponsel, sambil berdiri, sehari-hari), hasil yang diinginkan. Tanpa ini jangan mulai menggambar. | PRODUCT.md (baca segmen relevan) |
| 2 | **Periksa identitas visual** — muat konteks brand: token, tipografi, tone module, tata letak editorial yang sudah ada. Jangan menemukan bahasa baru untuk masalah lama. | `impeccable context` (sekali per sesi) + DESIGN.md root |
| 3 | **Konsep berdasar konteks produk** — putuskan: hierarki (apa focal point layar ini), komposisi (editorial, whitespace, golden ratio), ilustrasi tier mana (A/B/C), state (loading/empty/error). Dasarkan keputusan pada standar yang sudah di-commit, bukan selera ad-hoc; kalau butuh rujukan, cari per NIAT. | `search.py` UUPM per niat (panduan, bukan perintah) |
| 4 | **Cek konsep vs DESIGN.md** — kontrak warna/ikon/tier/radius/tone module. Konflik dengan docs/DESIGN.md = konsep yang salah, bukan docs yang salah (kecuali dibuktikan & didokumentasikan). | docs/DESIGN.md §1–§4 + craft-floor impeccable |
| 5 | **Bangun UI** — mobile-first (360px), tingkatkan ke tablet/desktop; komponen shadcn/ui existing (`src/components/ui`) + primitif Rutina; `.press` untuk sentuhan; animasi transform/opacity saja, hormati `prefers-reduced-motion`. | komponen existing + docs/DESIGN.md konvensi |
| 6 | **Lihat hasil nyata** — screenshot di 390px DAN 1440px, klik alur utamanya, cek console. Dilarang menyatakan selesai hanya karena kompilasi lolos. | browser (agent-browser / Playwright) — skill `rutina-browser-qa` fase Definition of Done |
| 7 | **Kritik visual & usability** — 10 dimensi: hierarki, focal point, komposisi, tipografi, ilustrasi, disiplin warna, microinteraction, responsif, dark mode, aksesibilitas. Screenshot dark mode juga. | `impeccable critique` (ter-skor) |
| 8 | **Perbaiki temuan** — perbaikan dikerjakan per temuan; jangan "nanti bareng-bareng" (regresi jadi sulit dilacak). | — |
| 9 | **Audit regresi** — heuristik mekanis + detektor slop + test: temuan high/medium baru wajib nol sebelum selesai. | `bun run audit:design` (baseline-aware) + `impeccable detect src/` + test journey relevan |

## Batas (dari task-book tetap berlaku)

- TIDAK redesign total; TIDAK ganti warna/font/komponen/identitas tanpa
  kebutuhan + bukti yang jelas.
- Token hanya berubah lewat `src/app/globals.css` (DESIGN.md root cerminan).
- Jangan buat skill desain baru yang menduplikasi impeccable/UUPM —
  perbaiki yang ada (lewat skill `rutina-skill-lab` bila perubahan signifikan).
