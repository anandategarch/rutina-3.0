# CLAUDE.md — Rutina 3.0

Panduan untuk agent AI yang bekerja di repo ini.

## Konteks proyek

- **Stack**: Next.js 16 (App Router, Turbopack), TypeScript strict, Tailwind CSS 4,
  shadcn/ui subset (komponen ada di `src/components/ui` — jangan bikin ulang), Prisma +
  SQLite, TanStack Query v5, Zustand, framer-motion, vaul, sonner.
- **Arsitektur**: SPA single-route (`src/app/page.tsx` → `RutinaApp`). Navigasi antar
  7 layar via Zustand store (`src/store/rutina.ts`), tersinkron ke `location.hash`.
  Data via API route handlers (`src/app/api/**`) — **jangan pakai Server Actions**.
- **Runtime**: bun. `bun run dev` (port 3000), `bun run lint`, `bun run typecheck`,
  `bun run db:push` setelah mengubah `prisma/schema.prisma`.
- **Test startup**: `bun run test:startup` (16 skenario integrasi + 12 performa,
  lihat `docs/PERF-FIRST-LOAD.md`). Schema boot: `ensureSchemaReady()` fast-path
  1 query pada DB sehat — JANGAN mengembalikan verifikasi per-tabel/DDL berulang.
  Katalog referensi di-ensure LAZY oleh route pemiliknya, bukan di jalur boot
  Beranda. Perf budget: first usable home ≤ 5 dtk (cold) / ≤ 3 dtk (warm) p50.
- **PERINGATAN DATABASE_URL**: shell sandbox bisa mengekspor `DATABASE_URL` lama yang
  menunjuk ke folder proyek lain — env proses **meng-override** `.env`. Saat memulai
  server, paksa secara eksplisit:
  `env DATABASE_URL=file:/home/z/my-project/db/custom.db bun run dev`.
  Gejala salah sambung: data tiba-tiba kosong / profil null.
- **Zona waktu**: semua "hari ini" wajib lewat `jakartaToday()` (`src/lib/rutina/format.ts`),
  bukan `new Date()` UTC.

## Design skills terpasang (resmi — WAJIB dipakai untuk kerja UI)

Repo ini membawa dua skill desain resmi ter-install (bukan sekadar prinsip yang
diadaptasi — file skill-nya benar-benar ada dan callable):

- **impeccable** 4.12.0 (Apache-2.0, © Paul Bakaus) — `.claude/skills/impeccable/`
  (SKILL.md, `reference/*.md`, detector engine). Provenance: `.claude/skills/impeccable/UPSTREAM.md`.
  - `context` — muat PRODUCT.md + DESIGN.md (root) + taste. Jalankan sekali per sesi
    sebelum kerja UI: `sh .claude/skills/impeccable/scripts/impeccable context`
  - `critique <target>` — review UX ter-skor; `audit <target>` — temuan teknis P0–P3.
  - `polish / layout / typeset / distill / harden / adapt / colorize / animate /
    onboard / optimize / clarify` — playbook per niat; `overdrive` TIDAK untuk app
    Operate seperti Rutina.
  - `detect` — detektor slop deterministik (no LLM):
    `sh .claude/skills/impeccable/scripts/impeccable detect <file|dir>` (exit 2 = ada
    temuan). Hook PostToolUse(Edit|Write)+Stop sudah aktif via `.claude/settings.json`.
- **ui-ux-pro-max** 2.15.0 (MIT, © NextLevelBuilder) — `.claude/skills/ui-ux-pro-max/`
  (SKILL.md, `scripts/search.py`, katalog data: 79 styles, 192 palet, 74 font pairing,
  119 UX guidelines, 25 chart, 22 stack). Provenance: `.claude/skills/ui-ux-pro-max/UPSTREAM.md`.
  - Cari berdasarkan NIAT (jangan baca seluruh CSV):
    `python3 .claude/skills/ui-ux-pro-max/scripts/search.py "<query satu masalah>" [--stack nextjs] [--domain ux|style|typography|chart|react|product]`
  - Gunakan hasilnya sebagai panduan, bukan perintah: **jika hasil konflik dengan
    CLAUDE.md/arsitektur Rutina, dokumentasikan konflik dan pertahankan keputusan
    Rutina** (contoh terdokumentasi: stack guideline menyarankan Server Actions;
    Rutina memakai API route handlers — keputusan arsitektur tetap).
- **Sumber kebenaran desain**: `PRODUCT.md` (product truth) + `DESIGN.md` root
  (visual system + token machine-readable untuk Impeccable) + `docs/DESIGN.md`
  (aturan implementasi, UX law, backlog audit). Token hanya boleh berubah lewat
  `src/app/globals.css` — DESIGN.md root hanyalah cerminan; jangan biarkan keduanya
  berbeda nilai.

## Skill tulisan terpasang (WAJIB untuk copy & dokumen)

- **humanizer** 4.0.0 (MIT, © blader) — `.claude/skills/humanizer/` (SKILL.md
  verbatim + provenance `UPSTREAM.md`). Standar prosa repo: hapus pola tulisan
  AI ("bukan X melainkan Y", penutup satu baris, pembuka panggung, em dash
  konektor universal, sisa chatbot, dst. — 26 pola) TANPA mengubah makna.
  Baca SKILL.md saat menulis/menyunting prose; kebijakan tanda baca,
  pengecualian (kutipan, nama piala, tagline), dan peta permukaan copy ada di
  `docs/VOICE.md` — itu sumber kebenaran copy, SKILL.md hanya metodenya.

## Design loop (wajib untuk perubahan UI)

Gabungan disiplin ui-ux-pro-max + impeccable (keduanya ter-install; lihat bagian
atas). Baca `docs/DESIGN.md` untuk design system lengkap.

1. **Muat konteks**: jalankan impeccable `context` sekali per sesi; baca DESIGN.md
   root + docs/DESIGN.md bila keputusan menyentuh token/aturan.
2. **Rencanakan** keputusan desain dulu: tujuan, tone, constraint, diferensiasi. Untuk
   keputusan baru (warna/font/gaya baru), dasarkan pada standar yang sudah di-commit,
   bukan selera ad-hoc. Cari panduan relevan via UUPM `search.py` per niat.
3. **Bangun** mobile-first (360px), tingkatkan ke tablet/desktop. Shell full-bleed,
   konten `max-w-[512px]` ter-center di layar lebar. Baca `reference/craft-floor.md`
   sebelum EDIT UI apa pun (floor kualitas + ban absolut).
4. **Lihat hasilnya** — jangan pernah selesai tanpa membuka halaman di browser:
   screenshot di 390px dan 1440px, klik alur utamanya, cek console.
5. **Audit**: `bun run audit:design` (heuristik 6 viewport) + `impeccable detect` —
   wajib 0 high sebelum selesai. Review manual 7 fase untuk perubahan besar.
6. **Non-negotiable**: target sentuh ≥44px, WCAG AA (teks ≥4.5:1, UI ≥3:1), focus
   indicator terlihat, `prefers-reduced-motion` dihormati, state loading/empty/error
   lengkap, konfirmasi aksi destruktif, safe-area insets.

## Konvensi kode

- Client components: gunakan `'use client'` hanya bila perlu; layar overlay & sheet
  di-load via `next/dynamic` (lihat `app-shell.tsx`).
- API routes: `NextResponse.json`, `export const dynamic = "force-dynamic"`,
  validasi input manual ketat (lihat rute existing sebagai pola).
- Animasi: `.press` untuk feedback sentuh, framer-motion untuk transisi; jangan animasi
  properti layout (height/width) pada elemen banyak — pakai transform/opacity.
- Toast: `sonner` via `toast.*` (sudah ter-mount di layout). Jangan buat sistem toast lain.

## Jangan lakukan

- Jangan commit `db/*.db`, `.env`, atau log (`*.log`).
- Jangan menambah dependensi besar tanpa alasan (bundle awal dijaga ramping).
- Jangan menulis rute baru di luar `/` tanpa diskusi — arsitektur adalah SPA.
- Jangan melewati langkah screenshot; "compiles" ≠ "works".
