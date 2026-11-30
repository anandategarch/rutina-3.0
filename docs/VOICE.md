# VOICE.md — Standar Copy Rutina 3.0

Standar prosa untuk semua teks yang dibaca pengguna dan semua dokumen repo.
Sumber standar: skill [humanizer](https://github.com/blader/humanizer) 4.0.0
(MIT, © blader) yang ter-install di `.claude/skills/humanizer/SKILL.md`,
berbasis Wikipedia ["Signs of AI writing"](https://en.wikipedia.org/wiki/Wikipedia:Signs_of_AI_writing).

Rutina menulis banyak prosa dari template, bukan dari manusia: pesan hero,
insight statistik, label kesiapan latihan, empty state. Prosa mesin paling
mudah jatuh ke pola tulisan AI. Standar ini menjaga agar copy Rutina tetap
terdengar seperti satu orang yang berpikir jernih, bukan seperti chatbot.

## Suara Rutina (Field Notes — Calm Editorial Utility)

- Hangat tapi faktual. Angka dan fakta dulu, dorongan moral secukupnya.
- Sapa "kamu", kalau pendek. Satu kalimat satu gagasan.
- Kalimat pendek bervariasi panjang. Titik lebih disukai daripada tanda seru.
- Detail spesifik mengalahkan frasa umum: "4 dari 6 misi sudah selesai" lebih
  baik daripada "kamu luar biasa hari ini".
- Data nyata dulu sebelum menulis copy: copy kontekstual selalu diturunkan
  dari payload aktual, tidak pernah angka palsu (aturan dari docs/DESIGN.md).

## Aturan utama (adaptasi 26 pola humanizer)

Pola lengkap ada di `SKILL.md`. Lima yang paling sering muncul di copy
aplikasi, dengan contoh bahasa Indonesia:

1. **"Bukan X, melainkan Y"** — kontras yang menambah bobot tanpa menambah
   fakta. Tulis langsung poinnya. Sebelum: "Ini bukan sekadar catatan,
   melainkan investasi." Sesudah: "Catatan ini membuat polamu terlihat."
2. **Penutup satu baris** — kalimat pendek yang mengulang paragraf sebelumnya
   ("Itulah kuncinya.", "Sederhana, kan?"). Hapus kalimat yang hanya mengulang.
3. **Pembuka panggung** — "Mari kita mulai", "Berikut yang perlu kamu tahu",
   "Jujur saja". Hapus pembuka, langsung ke poin. Tombol dan heading boleh
   berupa ajakan ("Tambah Kebiasaan") karena itu fungsional, bukan panggung.
4. **Em dash sebagai konektor universal** — lihat kebijakan tanda baca di bawah.
5. **Sisa chatbot** — "Semoga membantu!", "Ada yang bisa saya bantu?",
   "Tentu!". Hapus bungkusnya, simpan isinya. Paling berbahaya di template
   notifikasi karena mudah lolos review.

### Kebijakan tanda baca (em dash vs en dash)

| Konteks | Pakai | Contoh |
| --- | --- | --- |
| Konektor antarklausa di kalimat copy | `.`, `,`, `:`, atau `( )` | "Saldo sudah cocok dengan kas asli. Tidak ada selisih." |
| Rentang angka & hari | en dash `–` | "20–400 kg", "Sen–Min", "skala 0–5" |
| Judul dialog + tanggal | tetap ` — ` (konvensi judul) | "Tutup Hari — 28 November 2026" |
| Atribusi kutipan | tetap ` — ` (konvensi kutipan) | "\"Disiplin adalah jembatan.\" — B.J. Habibie" |
| Nama piala / fitur (proper name) | tetap ` — ` (bagian dari nama) | "Api Menyala — 7 Hari" |
| Tagline brand & label ikon | tetap ` — ` | "Rutina 3.0 — Rutinitas & Perkembangan Hidup" |

Alasan: satu em dash masih gaya editorial yang wajar, tetapi puluhan " — "
dalam satu aplikasi adalah ritme-oleh-aturan (pola §8 humanizer). Di layar
12px, titik dan koma juga lebih mudah dibaca daripada " — ".

### Pengecualian (jangan disentuh)

- `quote-catalog.ts` — kutipan orang asli, ditampilkan sebagai kutipan.
  Humanizer: biarkan kutipan apa adanya.
- `achievement-catalog.ts` — nama piala adalah proper name.
- Atribusi penulis kutipan di home-screen (`"teks" — penulis`).
- Tagline metadata, label ikon (`Rutina — ikon daun kembar`), nama fitur.
- Daftar field nyata ("Mood, energi, tidur" pada check-in memang tiga field)
  bukan triad paksa; triad paksa hanya tiga hal yang dibuat-buat lengkap.

## Peta permukaan copy (hasil audit 2026-11-30)

Audit mendata 1.398 string user-facing di 75 file. Klasifikasi relevansi
terhadap standar humanizer:

| Permukaan | File | Status |
| --- | --- | --- |
| Pesan kontekstual hero | `daily-focus-hero.tsx` | Tinggi — 4 state, ditulis dari data; 1 em dash + 1 frasa jualan diperbaiki |
| Insight keuangan (template) | `finance-screen.tsx` `insights` useMemo | Tinggi — prosa mesin per user; em dash konektor diperbaiki |
| Insight statistik (server) | `api/stats/route.ts` | Sudah patuh — faktual, terlacak ke data, tanpa dash |
| Label kesiapan latihan | `fitness-screen.tsx` | Tinggi — 3 chip status; em dash diperbaiki |
| Insight kebiasaan (template) | `habits-screen.tsx` | Tinggi — naikkan/turunkan target; em dash diperbaiki |
| Prompt refleksi jurnal | `journal-screen.tsx` | Sudah patuh — spesifik, personal; 1 em dash diperbaiki |
| Empty state & error | `illustrations.tsx`, `load-error-state.tsx`, tiap screen | Sudah patuh — instruksi nyata, tanpa jualan |
| Toast & validasi form | screen + sheet + `api.ts`, route handlers | Tinggi — pesan error wajib konkret; em dash diperbaiki |
| Kutipan harian | `quote-catalog.ts` | Pengecualian — kutipan asli |
| Piala & XP | `achievement-catalog.ts` | Pengecualian — proper name; deskripsi sudah faktual |
| Judul dialog/label ikon/tagline | `layout.tsx`, `icon.tsx`, footer profil | Pengecualian — konvensi judul |
| Komentar kode & dokumen internal | `/** */`, `CLAUDE.md` | Best-effort — tidak user-facing, tidak dirombak massal |
| Dokumen publik | `README.md`, `PRODUCT.md`, `docs/*.md` | Berlaku standar ini untuk tulisan baru; rombak besar tidak dijadwalkan |

## Cara kerja (mewajibkan untuk copy baru)

1. Tandai polanya. Baca copy sekali penuh; tandai pola SKILL.md §1–§26,
   terkuat dulu. Cek juga bentuk paragraf, bukan hanya kalimat.
2. Susun ulang langsung di poin. Simpan semua fakta, angka, nama, tanggal.
   Bagian generik diganti detail spesifik yang benar dari data.
3. Periksa ulang. Kalimat kunci: kontras "bukan X melainkan Y", penutup satu
   baris, triad paksa, em dash, bold hiasan. Pastikan tidak ada fakta hilang.
4. Terakhir: baca dengan suara pelan. Copy yang masih terdengar seperti
   chatbot berarti masih ada pola yang tersisa.

Untuk copy di file besar, jalankan pola pikir humanizer secara manual per
bagian; skill `humanizer` dipanggil agent saat menyunting prosa apa pun
(lihat `CLAUDE.md`).

## Audit berkala

```bash
# Heuristik cepat: em dash konektor di string user-facing (bukan komentar)
rg -n '"[^"]* — |`[^`]* — ' src -g '*.ts' -g '*.tsx'
# Sisa chatbot
rg -ni "semoga membantu|ada yang bisa saya bantu|tentu!|great question" src
```

Tinjau hasilnya dengan tabel kebijakan tanda baca di atas. Jalankan ulang
audit tiap kali menambah permukaan copy baru (sheet baru, fitur insight baru,
notifikasi baru), dan saat memperbarui skill humanizer upstream.
