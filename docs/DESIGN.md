# Rutina 3.0 — Design System & Standar UI/UX

## 0. Hubungan dokumen desain (satu sistem, bukan dua design system)

Ada TIGA dokumen yang saling melengkapi — jangan dianggap sumber yang bersaing:

| Dokumen | Isi | Konsumen |
|---|---|---|
| `src/app/globals.css` | **Sumber kebenaran token** (nilai CSS aktual, light + dark) | Semua komponen |
| `DESIGN.md` (root) | Visual system + **token machine-readable** (format Impeccable/DESIGN.md spec: frontmatter YAML + 8 section kanonik) | Skill impeccable (context/critique/audit membaca ini), agent lain |
| `docs/DESIGN.md` (file ini) | **Aturan implementasi, UX law, keputusan produk, backlog audit, atribusi** | Manusia + agent saat merancang/mereview |

Aturan konsistensi:

1. Token hanya boleh berubah di `globals.css`; `DESIGN.md` root adalah cerminan
   (mirror) untuk alat machine-readable. Jika nilai keduanya berbeda, `globals.css`
   menang dan mirror wajib diperbarui di commit yang sama.
2. Keputusan UX/produk baru dicatat di file ini (§ berurutan), bukan di `DESIGN.md` root.
3. Dilarang membuat design system paralel ketiga — perubahan identitas visual
   (warna/font/radius baru) WAJIB lewat `globals.css` + sinkronisasi kedua dokumen.

Dokumen ini mengikat keputusan desain Rutina 3.0 dan mengadopsi standar dari
**[ui-ux-pro-max-skill](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill)** (MIT,
NextLevelBuilder): 80 UI styles, 194 palet warna, 74 font pairing, 141 UX guidelines,
25 chart types, dan 22 tech-stack rule sets. Adaptasi dilakukan tanggal 25 Nov 2026
(commit audit pertama mengadopsi standar). **Sejak integrasi Nov 2026, kedua skill
ter-install resmi dan callable** — lihat §4a dan `CLAUDE.md` "Design skills terpasang".

## 1. Identitas visual (committed aesthetic)

| Aspek | Keputusan |
|---|---|
| Gaya | Field Notes — Calm Editorial Utility: kertas hangat, permukaan netral 85–90%, tipografi semibold, elevasi halus tanpa inset |
| Tema warna | Kertas `#f4f3ee` + hijau hutan `#315b48` (satu-satunya warna aksi utama); modul hemat: studio (steel blue), vault (teal), writer (terracotta), gold (sand), clay (brick) (rincian §1a) |
| Dark mode | Dukungan penuh via token CSS (`--*`), toggle di Profil |
| Display font | Nunito (variable 200–1000) — semua heading, terminal membulat playful |
| Body font | DM Sans (variable) — teks tubuh geometris bersih |
| Handwritten | Caveat (variable) — kutipan/aksen personal |
| Radius | Kartu 14–18px konsisten: `rounded-lg` (14px), `rounded-xl` (18px), FAB bulat |
| Shadow | Token `shadow-soft`, `shadow-lift`, `shadow-clay` (nilai sudah dinetralkan — tanpa inset glow/claymorphism) |

## 1a. Palet warna resmi "Field Notes" (Calm Editorial Utility)

Satu-satunya sumber warna UI adalah token CSS di `src/app/globals.css`.
Dilarang memakai kelas warna Tailwind mentah (`bg-emerald-500`, dsb.) atau hex
arbitrary (`bg-[#...]`) di komponen — semua lewat token. Palet ditetapkan
sebagai design directive "FIELD NOTES / CALM EDITORIAL UTILITY" dan
**divalidasi terhadap pedoman ui-ux-pro-max**: 34/34 pasangan warna kritis
WCAG 2.1 AA >= 4.5:1 (teks, modul solid+white, deep-on-soft, light & dark).

### Token inti (light)

| Token | Nilai | Peran |
|---|---|---|
| `--background` | `#f4f3ee` | Kertas hangat — 85–90% permukaan UI |
| `--foreground` | `#232a26` | Teks utama (13.2:1 di kertas) |
| `--card` / `--popover` | `#fcfbf7` | Permukaan kartu & sheet (netral, default) |
| `--primary` | `#315b48` | Hijau hutan — SATU-SATUNYA warna aksi utama (7.7:1 dgn putih) |
| `--secondary` | `#e8ebe5` | Chip, track, permukaan sekunder netral |
| `--muted` / `--muted-foreground` | `#e8ebe5` / `#606a63` | Permukaan + teks sekunder (5.1:1) |
| `--accent` | `#e6ede7` | Tint hijau — hover/highlight |
| `--destructive` | `#a3483c` | Brick muted — error & aksi destruktif |
| `--border` / `--input` | `#d9ded7` / `#d1d8d0` | Garis kartu & input |
| `--ring` | `#315b48` | Fokus keyboard |

### Ramp chart resmi (seri = makna modul, konsisten lintas layar)

`--chart-1` garden `#315b48` (seri utama/masuk) · `--chart-2` studio
`#4c6e86` · `--chart-3` vault `#3d766b` · `--chart-4` gold `#8a6b35` ·
`--chart-5` writer `#a15f49`; `--chart-out` clay `#a3483c` (negatif);
`--chart-neutral` `#8a9389` (netral). Dark mode memakai versi terang
(`#91b59b`, `#c0d4e0`, …) — makna seri tidak berubah antar tema.

### Tone modul (keluarga 3 tingkat: solid / deep / soft)

Disiplin **satu primer**: `garden` adalah satu-satunya warna aksi utama.
Warna modul dipakai HEMAT — hanya ikon, indikator kecil, label, state
aktif, dan seri chart; BUKAN latar kartu statistik (directive §4):

| Tone | Solid (teks putih aman) | Deep (teks di atas soft) | Soft (tint kecil) | Makna |
|---|---|---|---|---|
| `garden` | `#315b48` | `#294c3c` | `#e7eee8` | Kebiasaan, konsistensi, progres |
| `studio` | `#4c6e86` | `#3a566b` | `#e8edf1` | Workout, fitness, aktivitas fisik |
| `vault` | `#3d766b` | `#2f5c54` | `#e5eeeb` | Keuangan, tabungan, dompet, budget |
| `writer` | `#a15f49` | `#794534` | `#f1e8e3` | Jurnal & tulisan SAJA |
| `gold` | `#8a6b35` | `#695127` | `#f1ecdf` | Achievement, milestone, streak SAJA |
| `clay` | `#a3483c` | `#7b342d` | `#f3e7e4` | Bahaya, aksi destruktif, nilai negatif |
| `cream` | — | — | `#f4f3ee` | Ujung gradasi ilustrasi (fade ke kanvas) |

### Key warna entity (disimpan di DB)

Entity (`Habit.color`, `Wallet.color`, `SavingsGoal.color`) menyimpan KEY, bukan
hex — dipetakan ke tone via `src/components/rutina/habit-icons.ts`
(`HABIT_COLOR`):

`emerald→garden` · `amber→gold` · `teal→vault` · `rose→clay` ·
`orange→studio` · `stone→secondary`

### Dark mode (ringkas)

Canvas `#171d19` (hijau-hitam), kartu `#222a24`, teks `#e7ece6`; primer
menjadi `#91b59b` (sage terang, teks `#17231b`). Solid modul tetap gelap
(teks putih aman), deep menjadi terang (teks di atas soft gelap) — semua
kontras teruji WCAG AA.

## 2. Aturan interaksi mobile (non-negotiable)

- Target sentuh minimal **44×44px**. Pengecualian terdokumentasi: chip kalender
  7-kolom berukuran ~34×53px — memenuhi WCAG 2.5.8 AA (24px) dengan hit-area
  diperluas via pseudo-element (`after:-inset-x-1`); 44px mustahil secara fisik
  pada viewport 360px dengan 7 kolom + panah navigasi 44px. Blok pengecualian
  ditandai atribut `data-audit-tap-exception` agar `bun run audit:design`
  menghormatinya; elemen `disabled` dikecualikan dari cek fokus (WCAG 2.1).
- Safe area iOS: `pt-safe` / `pb-safe` / `env(safe-area-inset-*)` di semua tepi.
- Scroll container internal memakai `overscroll-contain`; `h-dvh` untuk tinggi shell.
- Sheet (vaul): footer submit sticky di luar area scroll, `<form onSubmit>` sungguhan,
  animasi buka/tutup tidak boleh hilang (sheet lazy-loaded tetap ter-mount setelah pakai).
- Navigasi halaman disinkronkan ke `location.hash` (`#bugar`, `#vault`, `#kebiasaan`,
  `#jurnal`, `#statistik`, `#profil`) — tombol/gesture back menutup overlay, bukan keluar app.
- Animasi menghormati `prefers-reduced-motion`: CSS (`@media` block) + `<MotionConfig
  reducedMotion="user">` untuk framer-motion. Hindari animasi infinite dekoratif.
- State wajib untuk semua data: loading (skeleton), empty (`EmptyState`), error
  (pesan + "Coba Lagi"), dan konfirmasi untuk aksi destruktif.

## 3. Standar teknis yang diadopsi

| Sumber | Aturan | Status di Rutina |
|---|---|---|
| `stacks/nextjs.csv` (60 rules) | App Router, metadata+viewport API, next/font, NextResponse, error.tsx, CSP headers, dst. | 21 patuh, 6 diperbaiki (error/not-found, CSP, OG image, variable font, dynamic import), 33 N/A (arsitektur SPA single-route by design) |
| `ux-guidelines.csv` (141 rules) | Touch target, kontras, reduced motion, back button, label form, ukuran font | 82 patuh, 9 diperbaiki (MotionConfig, hash sync, target 44px, kontras highlight, label, font size), sisanya backlog di bawah |
| `react-performance.csv` (44 rules) | Dynamic imports, memoisasi, debounce, optimistic update | 25 patuh, 2 diperbaiki (next/dynamic untuk overlay+sheet, content-visibility daftar jurnal) |

## 4. Audit berkelanjutan

```bash
bun run audit:design        # heuristik 6 viewport (360→1920) + integrity scan → design-audit/report.md
bunx playwright install chromium   # sekali, jika browser belum ada
sh .claude/skills/impeccable/scripts/impeccable detect src/ --json   # detektor deterministik (advisory ≠ gagal)
node scripts/capture-screens.mjs --out design-evidence-<label>       # bukti screenshot 7 layar × tema × viewport
node scripts/probe-dom.mjs      # verifikasi numerik DOM (h1, img)
node scripts/probe-a11y.mjs     # verifikasi numerik a11y (focus, label, ESC sheet)
```

Cek heuristik: horizontal overflow, focus indicator, tap target, kontras teks
(proksimasi), unsized media, accessible name, struktur heading, meta viewport/lang,
console error, plus **bracket-integrity** (kelas arbitrary `[max(`/`[min(` yang
kehilangan byte pembuka — silent safe-area loss; temuan high, exit 2).

CI (`.github/workflows/design-review.yml`) menjalankan 2 gate BLOCKING pada PR
yang menyentuh UI:

1. **Heuristic audit baseline-aware** — temuan baru high/medium menggagalkan PR;
   temuan historis diabsorpsi `design-audit-baseline.json` (committed). Baseline
   hanya diperbarui dengan alasan terdokumentasi di deskripsi PR:
   `node scripts/design-audit.mjs --url http://localhost:3000 --out design-audit --write-baseline design-audit-baseline.json`
2. **Impeccable detector** — temuan HARD (severity ≠ advisory) menggagalkan PR
   (`scripts/detector-gate.mjs --max-hard 0`); advisory hanya dilaporkan.

Reporting (tidak pernah gate): SARIF gabungan (`scripts/sarif-adapter.mjs`) di-upload
ke GitHub code scanning + artifact (report, screenshots, detect.json). Verifikasi
identitas server (`<title>` harus Rutina) mencegah audit salah sasaran.

Untuk review selera/interaksi (di luar jangkauan heuristik), gunakan 7 fase
design-review: interaksi & alur → responsif (375/768/1024/1440/1920) → polish visual
→ WCAG 2.1 AA → edge case → console/kesehatan. Playbook impeccable:
`critique` (skor UX) → `audit` (teknis P0–P3) → `polish`/`layout`/`typeset`/`harden`
untuk pass terarah (lihat CLAUDE.md "Design skills terpasang").

## 4a. Adopsi skill "Impeccable" (pbakaus/impeccable, Apache-2.0)

Skill desain dari Paul Bakaus — "design vocabulary for your coding agent":
24 playbook (`critique`, `audit`, `polish`, `layout`, `colorize`, dll.) + detektor
slop deterministik. Diadopsi 26 Nov 2026. Yang mengikat di Rutina:

**a. Craft floor (kualitas minimum, ban absolut)** — diverifikasi saat setiap
perubahan UI:
- Kontras: teks body & placeholder ≥ 4.5:1, teks besar ≥ 3:1, ikon/kontrol ≥ 3:1.
  Pada permukaan berwarna, teks sekunder diturunkan dari warna hue tersebut
  (bukan abu-abu generik). Alpha `/70` ke bawah pada teks kecil dihapus
  (ditemukan & diperbaiki: kutipan jurnal, hero saldo, ikon streak kosong).
- Kedalaman: shadow wajib punya offset + blur; halo warna offset-nol dilarang.
- `::selection`, caret, scrollbar, fokus keyboard, dan angka tabular **ditheme
  dari palet** (browser surfaces — bagian termurah yang paling sering dilupakan).
- Motion: satu momen otentik per layar, guard `prefers-reduced-motion` wajib
  (`.rise-in`, `.press`, `.press-squish`, `.bento-tile` semuanya ter-guard).
- State: hover, disabled, loading, error, empty selalu ada (sudah lengkap).
- Ban yang sudah diaudit sejak commit 198dbdd: tanpa gradient text, tanpa
  glassmorphism default, tanpa side-stripe border, tanpa kartu nested,
  tanpa eyebrow/kicker di atas heading, tanpa hero-metric template,
  tanpa emoji/glyph sebagai sistem ikon (hanya Lucide).

**b. Playbook yang dipakai rutin** (vokabel review):
`critique` (skor heuristik UX) → `audit` (kualitas teknis P0–P3) →
`layout` (ritme & grouping) → `colorize` (role token, bukan tumpukan swatch) →
`polish` (pass terakhir). Mode Rutina: **Operate** (aplikasi tugas harian) —
scanability, konsistensi, dan ekspektasi native mengungguli ekspresi;
identitas hidup di detail presisi.

## 4b. Layout "Bento Box Grid" (ui-ux-pro-max style #39, status: active)

Skill bento grid terverifikasi ADA di ui-ux-pro-max-skill
(`data/styles.csv` baris #39, slug `bento-box-grid`; varian legacy #53
dideprekasi dan menunjuk ke #39). Spesifikasi yang diadopsi:

| Token bento | Nilai di Rutina |
|---|---|
| `--grid-gap` | 10px (`gap-2.5`) di papan ringkas; 12–16px antar section |
| `--card-radius` | 18px (`rounded-xl` pada theme ini) — konsisten semua tile |
| `--card-bg` | `--card` (#fcfbf7) |
| `--page-bg` | `--background` (kertas `#f4f3ee`) |
| `--shadow` | `shadow-soft` (halus, ada offset+blur — bukan halo) |
| `--hover-scale` | 1.02 via `.bento-tile` (hanya tile interaktif, pointer presisi, hormati reduced-motion) |

Checklist skill #39 yang dipatuhi: grid responsif (2 kolom mobile →
1 kolom layar sempit), span kartu bervariasi, sudut konsisten, shadow halus,
konten muat di kartu, hover scale 1.02. Papan bento pertama: ringkasan Beranda
(`src/components/rutina/screens/home-screen.tsx`).

**Komposisi Beranda (revisi Des 2026 — Botanical Editorial, Expressive):**
redesign visual Beranda pada arah "Botanical Editorial" (branch
`feat/beranda-botanical-editorial`) mengubah lapisan presentasi TANPA
mengubah data, query, mutasi, atau perilaku. Komponen tetap sama; yang
berubah komposisi dan bahasa visualnya:

- **Daily Focus Hero = halaman pembuka jurnal.** RingStat garden 88px
  digantikan **LivingGarden** (`src/components/rutina/living-garden.tsx`):
  tanaman 5 tahap (benih → tunas → tumbuh → menjelang mekar → berbunga)
  yang diturunkan dari rasio misi selesai hari ini. Garis tanah putus-putus
  berfungsi sekaligus sebagai trek progres (terisi sejauh rasio + titik
  gold penanda) — indikator progres terintegrasi dengan ilustrasi.
  Semantik progres tetap dibawa teks + `role="progressbar"` di pemanggil;
  svg aria-hidden. Transisi tahap: `motion.g` scaleY/opacity dari titik
  tumbuh (guard `MotionConfig reducedMotion="user"`).
- **Anotasi Caveat menemani tanaman** ("N misi sudah tertanam" dst.) —
  aksen personal yang duplikatif dengan message → aria-hidden, `text-base`
  (langkah ramp resmi).
- **Lockup tanggal header**: nama hari (Nunito extrabold uppercase,
  garden-deep) + tanggal pendek — hierarki kop jurnal. Ranting botanical
  samar menetes di tepi kanan band (aria-hidden, band `overflow-hidden`
  supaya tidak memperlebar scroll — temuan test text-clipping).
- **Streak**: figur editorial + **stempel milestone 3/7/14/30 hari** dari
  `d.streak.current` nyata (tercapai gold + centang; menunggu netral
  dashed) + baris "menuju stempel N hari · X lagi" + sparkline lama.
- **Saldo**: aksen `ReceiptDoodle` kecil di pojok + garis total putus-putus
  ala kuitansi di bawah figur (ledger). Saldo/sparkline/kalkulasi tidak
  berubah.
- **Agenda = planner timeline**: kepala kelompok berikon waktu (Sunrise/
  Sun/MoonStar/Clock) + garis putus-putus, baris misi terhubung rel
  timeline dashed di kiri (stagger-rows pindah ke rel — cap 8 anak tetap).
- **Intensitas Misi** naik kelas jadi SectionCard + legenda skala
  (kosong → penuh). Sublabel jendela "7 hari terakhir" memakai teks polos,
  BUKAN DateStamp — disiplin satu stempel tanggal per layar untuk Rekap
  Pekan dijaga `tests/visual-system.spec.ts`.
- **Kutipan**: `LeafBookmark` kecil di pojok kiri (keluarga Jurnal).
- **Segel Tutup Hari**: animasi `.stamp-in` (rotate+scale turun, sekali
  saat muncul, guard reduced-motion di globals.css).

Disiplin aksen Beranda setelah redesign: focal point = tanaman hero
(fungsional, data-driven); aksen pendukung = ReceiptDoodle (Saldo),
LeafBookmark (Kutipan), selotip washi (Agenda — tetap momen signature);
stempel tanggal = Rekap Pekan saja. Tidak ada aksen pada Level, Sorotan,
Tutup Hari (baris), Rekap, atau Lintas Modul. Susunan tile pendamping,
chip misi berikutnya, CTA per state, dan seluruh kontrak test hero
(`hero-*`, `streak-label`, `#agenda-row-{id}`) tidak berubah.

**Komposisi Beranda (revisi sebelumnya — Daily Focus Hero):** tile ring misi
1 kolom × 3 baris digantikan **Daily Focus Hero full-width (col-span-2)**
di puncak papan (`src/components/rutina/daily-focus-hero.tsx`) — heading
"Fokus Hari Ini" (bukan eyebrow/kicker — ban craft floor tetap berlaku),
stempel tanggal editorial pendek di kanan, pesan kontekstual dari payload
aktual, chip misi berikutnya (item agenda pertama belum selesai, urutan
Pagi→Siang→Malam→Kapan saja), dan CTA per state: empty → Tambah Kebiasaan
(sheet habit); idle/in-progress → chip menuju baris misi di Agenda;
completed → Tutup Hari (scroll ke `#ritual-tutup-hari`) atau Buka Jurnal.
Empat state (loading/empty/in-progress/completed) memakai data aktual —
tanpa progres palsu saat skeleton. Susunan tile pendamping: Streak 1×1,
Level 1×1, Saldo full-span horizontal.

**Putaran koreksi edge-case (audit pasca-PR #4, Des 2026)** — keputusan
mengikat yang lahir dari temuan audit perilaku hero:

- **Satu CTA utama per keadaan.** Saat agenda kosong, CTA tambah kebiasaan
  hidup di hero saja; tombol header "Tambah" kartu agenda dan tombol aksi
  EmptyState tidak dirender (dulunya 3 tombol untuk aksi yang sama). Tombol
  header kembali saat daftar berisi. Regresi: `tests/daily-focus-hero.spec.ts`.
- **Copy empty state selalu faktual.** Agenda kosong TIDAK berarti pengguna
  belum punya kebiasaan (payload home menyaring agenda jadwal hari ini).
  Copy tidak boleh mengklaim "kebiasaan pertama" tanpa data yang
  membuktikannya — gunakan "Belum ada misi terjadwal hari ini" + arah ke
  Taman untuk atur jadwal.
- **Chip misi berikutnya menjangkau misi di luar preview.** `nextMission`
  dicari dari agenda penuh, preview dibatasi kuota 6 item / 3 per kelompok —
  chip bisa menunjuk misi tersembunyi. Kini chip mengekspansi daftar lalu
  scroll + fokus programatik ke baris misi (`#agenda-row-{id}`,
  `tabIndex={-1}` + ring focus-visible). Pola: state → render → effect
  scroll (bukan scroll sebelum baris ada).
- **Hari yang sudah ditutup bukan tugas.** Hero membedakan
  `dayCloseAvailable` (kartu ada) dari `dayCloseClosed` (`closed === true`).
  Saat sudah ditutup: subpesan "Hari ini sudah ditutup. Selamat
  beristirahat." dan CTA berubah menjadi Buka Jurnal — ritual yang selesai
  tidak ditawarkan lagi.
- **Penanda regresi layout.** Label hero (judul, tanggal, pesan, subpesan,
  misi berikutnya) diberi `data-audit-full-label` (`hero-*`) sehingga ikut
  sweep text-clipping 8 viewport × light/dark pada tiap CI.

## 4c. Sistem ilustrasi "Expressive Field Notes" (Des 2026, status: active)

Bahasa ilustrasi Rutina dikelola dalam TIGA skala — satu keluarga visual,
bukan koleksi gambar acak. Semua komponen ilustrasi/aksen memakai token
semantik (`var(--garden)` dst., ikut dark mode), stroke 1.6–2.2px, dan
elemen dekoratif selalu `aria-hidden` tanpa layout shift.

| Skala | Isi | Lokasi |
|---|---|---|
| A. Signature (120–180px) | Ilustrasi empty-state line-art (`Illo*` di `illustrations.tsx`), `GardenIllustration` 5 tahap, `LivingGarden` (tanaman progres harian Beranda — tahap dari rasio misi, garis tanah = trek progres), `JournalDoodle` | Empty state semua layar, Taman Pertumbuhan, hero Beranda, Jurnal |
| B. Editorial accents (20–64px) | `LeafSprig`, `TrailAccent`, `ReceiptDoodle`, `LeafBookmark`, `PressedFlower`, `CoinsDoodle` (`editorial.tsx`) | Satu aksen per layar: Kebiasaan (label tahap), Bugar (penutup ringkasan pekan), Keuangan (penutup arus kas + penutup kartu Anggaran Hari Ini), Jurnal (header Pola Penulisan), Profil (sudut avatar). Beranda (Botanical Editorial): ReceiptDoodle di Saldo + LeafBookmark di Kutipan + ranting samar di band header — focal point Beranda adalah LivingGarden (fungsional), bukan aksen |
| C. Achievement stamps | `AchievementStamp` (`editorial.tsx`) — dua ring (luar dashed, dalam solid) + ikon katalog; stempel mini milestone Streak Beranda (3/7/14/30 hari) | Koleksi Piala (Statistik), menggantikan kartu lingkaran lama; Streak Beranda (data `d.streak.current`) |

Keputusan mengikat:

- **Stempel berbasis data nyata.** `AchievementStamp` menampilkan
  `unlockedAt` terformat saat terbuka dan deskripsi katalog saat terkunci —
  dilarang mengarang tanggal, angka, atau milestone demi menampilkan stempel.
  `DateStamp` pada Rekap Pekan menampilkan rentang pekan berjalan yang
  dihitung dari `d.today` via `weekStart` (menggantikan label statis
  "Sen–Min").
- **Disiplin tone stempel.** Piala memakai keluarga **gold** (achievement/
  milestone SAJA, §1a) — koreksi dari kartu garden sebelumnya; terkunci
  netral + dashed agar koleksi terasa "menunggu diisi", bukan gagal.
- **Segel hari ditutup.** `SealCheck` (gold) hanya muncul saat
  `dayClose.closed === true` — milestone nyata, bukan ornamen tanpa kondisi;
  makna tetap dibawa teks kartu (segel dekoratif).
- **Ekspansi ilustrasi Vault (Des 2026 — permintaan pengguna: mutasi lebih
  ilustratif).** Tiga anggota baru keluarga vault: `IlloLedgerBook` (buku
  besar terbuka + pena + koin — empty state Mutasi Transaksi, menggantikan
  `IlloSearchList` generik), `IlloDailyAllowance` (amplop jatah terbuka +
  koin jatuh + matahari — empty state kartu Anggaran Hari Ini), dan
  `CoinsDoodle` (tumpukan koin — aksen penutup kartu Anggaran Hari Ini,
  penutup kanan-bawah seperti ReceiptDoodle). Disiplin tetap berlaku: aksen
  tidak bersanding dengan angka hero/chart; empty-state illo diperbolehkan
  per state kosong; badge tanggal harian di header grup mutasi adalah chip
  DATA NYATA (`aria-hidden`, tanggal dari `g.date`), bukan ornamen bebas.
- **Aksen tidak bersaing dengan data.** Aksen ditempatkan sebagai penutup
  kartu (kanan-bawah) atau pengiring label, TIDAK di samping angka hero,
  chart, atau nominal; satu aksen per layar, kartu lain tetap polos.
- **Selotip washi tetap momen dekoratif puncak Beranda**; stempel tanggal
  Rekap Pekan adalah anotasi editorial (teks nyata), bukan ornamen kedua.

### §4c.1 Karakter modul "Full Visual Transformation" (Des 2026, status: active)

Ekspansi §4c ke seluruh layar — setiap modul memperoleh karakter yang khas
di atas bahasa bersama Field Notes, tanpa token baru dan tanpa mengubah data:

- **Beranda — Living Botanical Dashboard (benchmark).** LivingGarden tetap
  focal point fungsional; caption tile sempit memakai pola kelompok-kata
  `whitespace-nowrap` (pemenggalan hanya di pemisah "·").
- **Kebiasaan — Botanical Habit Journal.** Baris kebiasaan berbentuk TINT
  tanpa border (bukan kartu bersarang); status hari ini terbaca dari warna
  baris (selesai = garden-soft, belum = netral, arsip = paling pudar).
  Penanda tahap per kebiasaan dari streak nyata (≥7 Sprout, ≥14 Leaf,
  ≥30 Flower2, aria-hidden).
- **Bugar — Editorial Fitness Studio.** Disiplin tone dipulihkan: Hidrasi
  kembali ke studio (dulu pinjam vault milik Keuangan), Coach Latihan
  studio (dulu gold yang hanya untuk achievement). Rekor Pribadi memakai
  border dashed gold — echo bahasa stempel untuk pencapaian nyata.
- **Keuangan — Personal Ledger.** Hero saldo diberi garis kuitansi
  putus-putus di bawah figur (senada kartu Saldo Beranda); baris tujuan/
  langganan/Hari Bolong jadi tint tanpa border; tone legacy `sage` di
  kartu Temuan dimigrasi ke token garden resmi. Ekspansi Des 2026:
  kartu **Anggaran Hari Ini** (jatah harian = sisa anggaran/pemasukan ÷
  hari tersisa, dikurangi terpakai hari ini, + rekomendasi harian berbasis
  data nyata) membawa garis kuitansi dashed dan aksen `CoinsDoodle` sebagai
  penutup; **Mutasi Transaksi** memakai strip ringkasan masuk/keluar/selisih
  (tint tanpa border), badge tanggal harian per grup, dan tile ikon kategori
  ber-tone (soft bg + deep fg, tanpa kartu bersarang).
- **Jurnal — Tactile Paper Journal.** Kartu entri jadi baris tint halaman
  notebook; prompt refleksi tampil dalam Caveat (keluarga kutipan,
  teks tetap dari katalog).
- **Statistik — Editorial Data Observatory.** Kartu bersarang "Riwayat
  misi harian" diganti pembatas editorial border-t (§4d); setiap grafik
  rentang waktu membawa label periode; Komposisi Kategori sengaja tanpa
  periode (snapshot kebiasaan aktif, bukan rentang waktu).
- **Profil — Personal Field Guide.** Suara Identitas migrasi `sage` →
  garden; baris Ekspor/Pulihkan jadi tint; Zona Kritis tetap clay tanpa
  ornamen di dekat aksi destruktif.
- **Aturan flatten bersama.** Daftar di dalam SectionCard memakai baris
  tint `bg-secondary/50` (atau soft tone modul) TANPA border+shadow —
  kartu di dalam kartu tetap dilarang (craft floor). Aksen tetap SATU per
  layar; tidak ada ilustrasi baru pada kartu berangka.

## 4d. Golden Ratio — Supporting Composition Principle (Des 2026)

Golden Ratio (φ = 1.618, proporsi mayor 61.8% : minor 38.2%) adalah prinsip
komposisi tambahan di Rutina. Ia membantu memutuskan hubungan antara konten
utama dan pendukung — ia bukan design system baru dan tidak menggantikan
token resmi.

Aturan yang mengikat:

1. Rasio 61.8:38.2 dipakai hanya ketika memperjelas hubungan konten utama dan
   pendukung. Tidak semua kartu dan layout membutuhkannya; pembagian 60:40,
   2:1, atau 1:1 tetap sah bila UX-nya lebih baik.
2. Pada layout dua kolom, gap dikurangi lebih dulu sebelum membagi proporsi:
   `Available = Container − Gap`, lalu `Main = Available × 0.618` dan
   `Secondary = Available × 0.382`.
3. Typography dan spacing tetap mengikuti token Rutina (§ spacing resmi
   4/8/10/12/16/24, ramp tipografi di `DESIGN.md` root). Hasil kalkulator
   golden-ratio (6.11, 9.89, 25.89, dst.) bukan angka spacing yang sah.
4. Komposisi ilustrasi boleh memakai phi grid atau golden spiral sebagai
   panduan penempatan focal point dan ruang kosong — keduanya TIDAK boleh
   tampil sebagai ornamen terlihat di UI.
5. Responsive mengutamakan keterbacaan: di kolom sempit, komposisi phi boleh
   diturunkan menjadi stack vertikal atau proporsi yang lebih longgar;
   akurasi matematis tidak pernah mengalahkan usability.
6. Kasus terdokumentasi (Des 2026): Daily Focus Hero memakai φ sebagai
   referensi jarak visual-informasi — ring 88px + gap token 16px, sisanya
   kolom informasi; rasio horizontal 61.8:38.2 sengaja TIDAK dipaksakan
   karena ring berukuran tetap dan kolom informasi membutuhkan ruang agar
   pesan dan chip misi tetap terbaca tanpa pemenggalan kasar. Hero Statistik
   memakai φ untuk ritme vertikal: blok utama (ring + XP) dipisah 16px dari
   zona pendukung (chip streak, riwayat sparkline) lewat pembatas editorial,
   menggantikan kartu bersarang. Hero Total Saldo Keuangan TIDAK diubah —
   nominal sudah menjadi focal point dan pita tombol grafik sudah
   berimbang; memaksakan rasio hanya menghasilkan angka φ yang sempurna
   tanpa keuntungan visual.
7. Ilustrasi `JournalDoodle` (168×104 ≈ 1.615) dipertahankan; viewBox
   `GardenIllustration` (320×170) tidak diubah demi mengejar angka φ.

## 5. Fitur "Jaga Catatan" (treatment lupa, ditambahkan 27 Nov 2026)

Lapisan anti-lupa lintas modul — setiap kasus "lupa" pun dampak yang
diquantifikasi dan treatment yang jelas, tanpa menghukum:

| Kasus | Deteksi | Dampak yang ditampilkan | Treatment |
|---|---|---|---|
| Lupa catat keuangan | `/api/vault/misses` — hari lampau 30 hari tanpa satu pun transaksi | Estimasi rupiah (median belanja harian × hari bolong) + % pengeluaran bulan berjalan | **Catat Mundur** (sheet transaksi ber-tanggal hari bolong) · **Rekonsiliasi Kas** (selisih ditutup 1 transaksi "Penyesuaian") |
| Kebiasaan bolong karena lupa | hari terjadwal tanpa log done (14 hari terakhir) di drawer habit | Pola lupa: weekday paling sering bolong (30 hari) + saran | **Rumah Kaca** — 1×/pekan, hari berpelindung netral: streak tidak putus, tidak juga bertambah |
| Hari belum "ditutup" | `dayClose` di `/api/home` (hanya hari ini WIB) | Checklist 3 baris | **Tutup Hari** — misi · kas · refleksi; semua beres → state gold |

Keputusan desain yang mengikat (melanjutkan §1a):

- Tone **clay** dipakai untuk blok "Dampak lupa catat" (nilai negatif/risiko) —
  bukan merah mentah; kartu tetap tenang, angka tetap tabular.
- State "hari ditutup rapi" memakai **gold** (milestone/achievement, sesuai
  disiplin §1a) — checklist baris yang beres memakai **garden** (progres).
- Rekonsiliasi menulis kategori sistem `penyesuaian` (ikon Scale, tone vault) —
  kategori ini tidak muncul di pilihan manual sheet transaksi.
- Streak setelah Rumah Kaca memakai semantik identik server & klien
  (`computeHabitStreaks` + helper klien) — sumber kebenaran tetap server.

## 5a. Lapisan pengalaman profesional (Des 2026, status: active)

Fitur yang menjadikan Rutina terasa seperti aplikasi profesional pada kanal
keyboard dan momen pencapaian — dikejar setelah permintaan eksplisit pengguna
("terapkan fitur ala aplikasi profesional + animasi CSS/motion/anime.js").
Semua keputusan di bawah mengikat dan menghormati identitas Field Notes:

1. **Palet perintah keyboard (Ctrl/Cmd+K)** — `command-palette.tsx`. Navigasi
   7 layar + aksi cepat pencatatan + serahan kueri ke Pencarian Cepat (TIDAK
   menduplikasi API cari — QuickSearchSheet tetap satu-satunya pencari data,
   palet adalah jalur keyboard-first). Chunk lazy saat bukaan pertama (pola
   sheet lain). Aksesibilitas: role listbox/option + aria-activedescendant,
   panah/Home/End/Enter, item ≥44px. Footer palet memuat legenda tombol.
2. **Pintasan keyboard global** — `use-global-shortcuts.ts`: Ctrl/Cmd+K (palet),
   `?` (daftar pintasan), `n` (Tindakan Cepat), sekuens `g`+`h/b/u/k/j/s/p`
   (lompat layar). TIDAK aktif saat mengetik di input/textarea maupun saat
   overlay apa pun terbuka (Radix menangani Esc) — ketikan pengguna tidak
   pernah "dicuri" pintasan.
3. **Haptic (Vibration API)** — `haptics.ts`: pola `light` (ketukan 8ms) untuk
   nav/hub/palet, `success` (stempel dua ketukan) di SavePop. No-op di platform
   tanpa dukungan (iOS Safari web) — dipasang tanpa kondisi. DILARANG menambah
   pola/baru tanpa kebutuhan: getar yang sering terasa murahan.
4. **Angka kunci berhitung (CountUp)** — `count-up.tsx` (framer-motion
   `animate` pada rAF, tulis DOM langsung). HANYA pada figur utama layar
   (streak + XP Beranda, Total Saldo Keuangan) — angka sekunder tetap statis
   agar halaman tidak ramai. Server render tetap nilai final (tanpa hydration
   mismatch); reduced-motion → nilai final langsung.
5. **Celebrasi burst (anime.js v5)** — `celebrate-burst.tsx`: semburan 16
   partikel daun/titik token modul saat transisi besar (semua misi tuntas,
   stempel streak 3/7/14/30 baru, Tutup Hari emas, piala baru). Transform/
   opacity saja; reduced-motion dilewati TOTAL; maksimal 1 burst bersamaan;
   chunk anime.js di-import dinamis hanya saat celebrasi pertama (keputusan
   exception atas prinsip "bundle stays lean": permintaan eksplisit pengguna
   + lazy import menjaga jalur startup tetap tanpa anime.js).
6. **Evaluator piala** (menutup piala#0) — `achievements-eval.ts`: 9 kriteria
   dari data nyata; tulis idempoten kondisional (`updateMany WHERE unlockedAt
   IS NULL`); evaluasi PASIF di GET /api/home (hanya hari ini WIB, TTL 30 dtk
   per proses) dan GET /api/stats (segar) — kompromi GET-menulis dianggap
   layak karena tulisannya adalah progres pengguna yang idempoten & murah.
   Piala baru muncul sebagai SavePop kind `piala` (cawan digambar tangan,
   tanda Caveat "piala baru") + burst, sekali per piala per sesi
   (`trophy-announce.ts`), baik di Beranda maupun Statistik.
7. **Undo hapus** — hapus transaksi & catatan jurnal kini dapat diurungkan:
   toast 7 dtk dengan tombol "Urungkan" membuat ulang data 1:1 dari payload
   asli; urungkan sukses = SavePop kind `restore` + invalidasi cache yang
   sama. Habit DELIBERATE tanpa undo: arsip adalah jalur pulih resminya dan
   hapus habit sudah melewati konfirmasi destruktif.
8. **Banner offline** — `offline-banner.tsx`: chip kecil di atas bottom-nav
   saat navigator offline ("Data terakhir yang tersimpan sedang ditampilkan")
   — kejujuran status untuk offline-cache yang sudah ada; hilang saat online
   (slide-up AnimatePresence, role=status aria-live polite).

## 6. Backlog prioritas (temuan audit yang belum diperbaiki)

Sudah selesai dan dikeluarkan dari daftar: buang-perubahan konfirmasi (#2 lama —
`ConfirmDiscard` dipakai semua sheet), progressive disclosure daftar panjang
(#9 lama — semua layar memakai `ShowAllToggle`), dan `content-visibility`
(#7 lama — jurnal, mutasi keuangan, perpustakaan kebiasaan). Tambahan terverifikasi
2026-11: badge "arsip" quick-search naik 10px -> 11px (floor teks fungsional
ramp DESIGN.md; audit design-intelligence 30 Nov), state gagal muat layar Bugar (gate penuh + banner sebagian + retry per tab),
state gagal muat Jurnal (gate penuh saat tanpa cache), tombol dialog seluruh layar
kini ≥44px (`press min-h-[44px]`), retry riwayat sheet (makanan/gerakan/pencarian)
benar-benar memuat ulang, `aria-pressed` chips otot, `aria-controls` daftar beban,
gap chip ≥8px, dan paragraf bantuan multi-kalimat naik ke `text-sm`.
Tambahan terverifikasi Des 2026: **ux#55** (validasi inline per-field kini
menyapu seluruh sheet — `FieldError` + `aria-invalid` + `aria-describedby` —
dan form dalam layar: kategori baru transaksi, berat badan, target kalori,
sasaran kebugaran, nama profil), **ux#138** (jalur gagal simpan persisten:
`SaveErrorBanner` di footer sheet/dialog — termasuk prop `error` pada
`DrawerActions` Keuangan — menerima pesan Error maupun string validasi),
**ux#56** (on-blur numerik: nominal, kalori, 3 makro, durasi, target habit,
sleep, berat), dan **ux#134** (tombol submit tak lagi dimatikan berdasarkan
validasi — berat badan & Simpan Jurnal kini aktif dan menjelaskan lewat
pesan inline saat diklik). Catatan: toast masih dipakai untuk galat aksi
daftar (hapus transaksi/anggaran/latihan) dan rollback optimistic check-in
— kanal itu tepat karena konteksnya bukan form.

Sisa backlog (urutan prioritas):

1. **ux#4 / app-interface#9** — sheet & dialog sudah masuk history stack
   (koordinator `useOverlayHistory`), sisa pekerjaan: uji manual tombol Back
   Android/PWA di perangkat asli untuk memastikan nested overlay di PWA.
2. **ux#52 / nextjs#38** — analisis ukuran bundel (`@next/bundle-analyzer`).
3. **nextjs#51 (lanjutan)** — CSP dengan nonce per-request via middleware (menghapus
   `'unsafe-inline'`).
4. ~~**piala#0** — evaluator kriteria piala belum ada~~ **SELESAI Des 2026**
   (lihat §5a poin 6): `achievements-eval.ts` menulis `unlockedAt` dari 9
   kriteria data nyata; terverifikasi runtime (habit uji → "Langkah Pertama"
   terbuka sekali, panggilan ulang idempoten, data uji dibersihkan).
5. ~~**import/reset galat** — kegagalan impor data & reset masih memakai toast~~
   **SELESAI Des 2026**: dialog Pulihkan Data & dialog Reset kini memakai
   `SaveErrorBanner` inline (persis seperti form lain) — dialog TETAP TERBUKA
   saat gagal, banner persisten sampai percobaan berikutnya dengan tombol
   "Coba Lagi"; terverifikasi runtime (cadangan JSON kosong → "Cadangan kosong,
   tidak ada yang dipulihkan" tampil inline, bukan toast).

## 6b. Catatan migrasi animasi — `motion` package (motion.dev)

Des 2026: permintaan eksplisit pengguna — tiga stack animasi: **CSS
(keyframes/transitions)**, **Motion (paket `motion`, motion.dev)**, dan
**Anime.js**. Seluruh import `framer-motion` (9 file) dimigrasi ke
`motion/react` (paket `motion` v14 — kelanjutan resmi framer-motion, API
identik: `motion`, `AnimatePresence`, `MotionConfig`, `useReducedMotion`);
dependensi `framer-motion` dihapus dari package.json. Ukuran jalur startup
tidak berubah (kode pustaka sama), lazy-load anime.js pada celebrasi pertama
tetap dipertahankan. Terverifikasi runtime: sheet check-in (spring), SavePop
stempel (AnimatePresence + spring + pathLength), command palette, dan banner
offline semuanya berfungsi di bawah `motion/react`.

## 7. Atribusi

Standar & tool audit diadaptasi dari ui-ux-pro-max-skill (MIT License,
© NextLevelBuilder) — `scripts/design-audit.mjs` dan `.github/workflows/design-review.yml`
memuat header atribusi. Data aturan asli tidak disalin ke repo ini; lihat repo sumber
untuk `ux-guidelines.csv`, `stacks/nextjs.csv`, `react-performance.csv`.

Prinsip craft-floor, playbook review, dan aturan browser-surface diadaptasi dari
[impeccable](https://github.com/pbakaus/impeccable) (Apache-2.0, © Paul Bakaus) —
vokabel desain untuk coding agent. Ketentuan asli tidak disalin utuh ke repo ini;
lihat `skill/reference/craft-floor.md` di repo sumber.
