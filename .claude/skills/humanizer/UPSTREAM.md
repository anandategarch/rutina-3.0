# Upstream Provenance — humanizer

- Upstream: https://github.com/blader/humanizer
- Installed version: 4.0.0 (`metadata.version` di SKILL.md upstream)
- Upstream commit at install time: `a32f24407364c74c812b43c15926d638bee1e072` (2026-11-19,
  "Merge pull request #344 from kelsey-fecho/patch-1")
- Install method: git clone shallow + salin verbatim `SKILL.md` dan `LICENSE`
  ke `.claude/skills/humanizer/` (polo sama dengan skill impeccable:
  file skill di-commit agar setiap clone/agent mendapat toolchain yang sama).
- License: MIT (see `LICENSE`) — © blader (Bret Taylor)
- Home: https://github.com/blader/humanizer
- Sumber pola: Wikipedia "Signs of AI writing" (WikiProject AI Cleanup)

## Contents

- `SKILL.md` — skill entrypoint: alasan AI-terdengar-begot + 26 pola tulisan AI
  (6 kelompok A–F, dinomori dari terkuat), proses kerja 4 langkah
  (mark tells → draft → check claims → final), mode output
  (pasted/file/embedded), aturan voice dan kapan tidak bertindak.
- `LICENSE` — MIT upstream, disalin verbatim.

## Peran di Rutina

Humanizer adalah standar copy/prosa repo (lihat `docs/VOICE.md`): dipakai saat
menulis atau menyunting SEMUA prosa yang dibaca pengguna — copy UI, pesan
kontekstual template (hero, insight, readiness), empty state, toast, prompt
jurnal, serta dokumen repo (README, PRODUCT.md, docs/**). Kutipan orang asli
(quote-catalog), nama piala, dan atribusi penulis kutipan dikecualikan.

## Updating

Untuk memperbarui versi upstream, clone repo, salin `SKILL.md` + `LICENSE`
terbaru, perbarui commit hash & versi di file ini, lalu jalankan ulang audit
copy (`docs/VOICE.md` § Audit berkala) untuk memastikan tidak ada copy Rutina
yang kembali mengandung pola baru.
