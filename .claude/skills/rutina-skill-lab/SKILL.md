---
name: rutina-skill-lab
description: "Mengelola siklus hidup skill AI di repo Rutina 3.0: menganalisis kebutuhan skill baru, mencegah duplikasi skill, membuat dan menyunting SKILL.md (YAML frontmatter valid, nama/deskripsi pemicu jelas, progressive disclosure, pemisahan instruksi/references/scripts), menyiapkan test prompt, dan mengevaluasi kualitas skill lewat evals/evals.json (test case realistis + expected output + assertion). Gunakan saat: ingin membuat/mengubah skill .claude/skills/*, menilai apakah sebuah skill masih layak dipakai, atau memverifikasi klaim perbaikan skill."
---

# Rutina Skill Lab

Mengadaptasi metode `anthropics/skills` (skill-creator) untuk repo ini.
Skill = aset engineering: harus bisa dievaluasi, bukan hanya ditulis.

## Prinsip

1. **Cegah duplikasi dulu.** Sebelum membuat skill baru, inventarisasi yang
   ada (`ls .claude/skills/`). Jika kebutuhan bisa dilayani skill existing
   (impeccable / ui-ux-pro-max / humanizer / rutina-browser-qa),
   PERBAIKI skill itu — jangan buat baru. Duplikasi = dua sumber kebenaran.
2. **Satu skill = satu niat jelas.** Nama mendeskripsikan pekerjaan,
   `description` (frontmatter) mendeskripsikan KAPAN harus dipakai —
   sebutkan trigger eksplisit (kondisi tugas pengguna), bukan pujian diri.
3. **Progressive disclosure.** SKILL.md ringkas (idealnya < 500 baris):
   instruksi inti saja; detail ke `references/*.md` (dibaca saat dipakai),
   kode ke `scripts/`, contoh ke `evals/`. Jangan tumpuk semuanya di satu file.
4. **Frontmatter valid.** Wajib `name` + `description`; opsional `version`,
   `license`, `metadata`. `name` = lowercase-hyphen, konsisten dengan folder.
5. **Bukan benchmark palsu.** Klaim "skill ini meningkatkan kualitas" wajib
   dibuktikan lewat evals yang JELAS DILAKUKAN (output nyata dicantumkan).
   Jika lingkungan tidak mendukung evaluator otomatis, gunakan evaluasi
   manual transparan dan katakan demikian.

## Siklus hidup

### A. Analisis kebutuhan

- Apa masalah konkret yang berulang? Seberapa sering? Siapa penggunanya
  (agent masa depan dengan konteks nol)?
- Apakah ini pengetahuan (→ references) atau kebiasaan kerja (→ instruksi
  langkah) atau alat (→ scripts)?
- Output: 2–3 kalimat kebutuhan. Jika tidak bisa ditulis, skill belum layak dibuat.

### B. Cek tabrakan

- `rg -l "<kata kunci>" .claude/skills/*/SKILL.md` — adakah skill dengan
  domain sama? Jika ya: perbaiki deskripsi/isi skill itu, atau pecah dengan
  batas domain yang tegas (dokumentasikan batasnya di kedua SKILL.md).

### C. Menulis SKILL.md

Struktur yang telah terbukti di repo ini (lihat `rutina-browser-qa`):

```
.claude/skills/<nama-skill>/
  SKILL.md            # frontmatter + kapan dipakai + non-negotiable + langkah
  references/*.md     # detail yang dibaca saat eksekusi (progressive disclosure)
  scripts/            # alat deterministik (opsional; node/bun, tanpa dependensi baru)
  evals/evals.json    # test case + expected + hasil evaluasi
```

Aturan penulisan:
- Mulai dari "Kapan WAJIB dipakai" (trigger) dan "Non-negotiable" (larangan
  keras) — agent membaca ini untuk keputusan pakai/tidak pakai.
- Tiap langkah harus dapat diverifikasi (perintah konkret + hasil yang
  diharapkan). Hindari saran kabur ("perhatikan kualitas").
- Bahasa: Indonesia (konsisten dengan CLAUDE.md dan docs existing).
- Rujukan file nyata dengan path relatif repo — path harus ADA (verifikasi!).

### D. Evaluasi

Setiap skill baru atau yang diubah signifikan WAJIB punya
`evals/evals.json` (lihat format di bawah) dengan minimal 2–3 test case
realistis. Evaluasi dilakukan dengan BENAR-BENAR menjalankan test prompt
(di sesi agent ini atau manual) dan mencatat hasil aktual.

Kemampuan lingkungan ini: TIDAK ada subagent/evaluator otomatis untuk skill
→ gunakan **evaluasi manual transparan**: jalankan tiap test prompt,
catat observasi konkret (apa yang dilakukan, apa output, apa yang benar/
salah), dan tulis di field `results.notes`. Jangan mengarang skor.

### E. Iterasi

- Temuan eval → perbaiki instruksi (bukan deskripsi saja) → jalankan ulang
  eval yang gagal → catat hasil kedua di `results.notes`.
- Perubahan kecil: catat di `results.changelog`.
- Skill yang terbukti menyesatkan: tandai deprecated di deskripsi +
  rujukan penggantinya, atau hapus (komit terpisah dengan alasan).

## Format evals/evals.json

```json
{
  "skill": "<nama-skill>",
  "version": 1,
  "evaluatedAt": "YYYY-MM-DD",
  "method": "manual-transparan | subagent | otomatis",
  "testCases": [
    {
      "id": "tc-1",
      "prompt": "<test prompt realistis — apa yang user/mesin minta>",
      "context": "<kondisi awal: file, state, data>",
      "expected": "<perilaku & output yang benar>",
      "assertions": [
        "<kondisi yang bisa diverifikasi secara objektif>"
      ],
      "results": {
        "status": "pass | fail | partial",
        "notes": "<observasi aktual dari eksekusi nyata>",
        "changelog": ["<perubahan instruksi setelah temuan>"]
      }
    }
  ],
  "notes": "<temuan umum, perbaikan, rekomendasi>"
}
```

Aturan integritas:
- `status` hanya diisi setelah eksekusi nyata; tanpa eksekusi → field
  `results` kosong + `method` menjelaskan keterbatasan.
- Jangan menghapus test case yang gagal — perbaiki atau dokumentasikan
  blockernya.
- Bandingkan dengan/tanpa skill hanya jika lingkungan mendukung (opsional;
  repo ini memakai evaluasi manual).

## Definisi selesai (skill baru/diubah)

1. SKILL.md ringkas + frontmatter valid + trigger jelas.
2. references/scripts dipisah dan path-nya valid (semua dirujuk = ada).
3. evals/evals.json: 2–3 test case + hasil eksekusi nyata tercatat.
4. CLAUDE.md diperbarui: kapan skill dipakai + hubungannya dengan skill lain
   (ringkas — JANGAN salin isi SKILL.md).
5. Tidak ada dua sumber kebenaran yang bertentangan (cek: docs/DESIGN.md,
   docs/VOICE.md, CLAUDE.md, skill sejenis).
