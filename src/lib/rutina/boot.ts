import { db } from "@/lib/db";
import { withDbRetry } from "@/lib/rutina/db-retry";
import { isP2002 } from "@/lib/rutina/catalog-ensure";
import { ensureSchema } from "@/lib/rutina/schema-ensure";
import { classifyDbError, obsBootEvent } from "@/lib/rutina/obs";

/**
 * Boot data Rutina — dipisah per tanggung jawab (perf/critical-first-load).
 *
 * SEJARAH (versi lama): `ensureBootData` menjalankan SEKALIGUS schema-heal +
 * buat profil + 4 katalog referensi BERURUTAN di depan SETIAP route GET pertama
 * per proses. Pada cold start serverless + Turso itu ±6 round-trip katalog
 * (quote/food/achievement: COUNT; exercise: findMany 1000 baris) SETELAH ±35
 * round-trip schema — semua BLOK data utama Beranda, padahal:
 *  - Beranda hanya butuh: schema siap + profil + data utama.
 *  - Katalog kutipan/makanan/piala/gerakan cuma dipakai modul terkait.
 *
 * Desain baru — tiga lapis terpisah, dipilih SESUAI KEBUTUHAN route:
 * 1. ensureSchemaReady() — self-heal skema DDL aditif; fast-path 1 query pada
 *    DB sehat (lihat schema-ensure.ts). WAJIB sebelum query yang bergantung
 *    pada tabel (memperbaiki race P2021: dulu query utama berjalan paralel
 *    dengan self-heal yang masih berlangsung).
 * 2. getProfile() — baca profil; create-if-missing race-safe (P2002 = sudah
 *    dibuat instance lain). Gagal baca → fallback DEFAULT_PROFILE yang jujur.
 *    Versi lama selalu MENCoba INSERT setiap cold boot; kini tulis hanya bila
 *    barisnya memang belum ada (hemat 1 tulis Turso per instance).
 * 3. ensureQuoteCatalog / ensureFoodCatalog / ensureAchievementCatalog /
 *    ensureExerciseCatalog — diinisialisasi OLEH ROUTE MODUL TERKAIT saat
 *    pertama kali dipanggil (sekali per proses, memoized di catalog-ensure),
 *    bukan di jalur kritis Beranda.
 *
 * Semua tetap idempoten & aman untuk instance Vercel yang berjalan bersamaan.
 * Kegagalan katalog/data-boot dicatat (obs) — tidak pernah melempar ke jalur
 * baca; kegagalan koneksi DB yang sesungguhnya tetap terjadi di query route
 * masing-masing (dipetakan 500 oleh handler route — jujur, bukan disembunyikan).
 */

/** Profil default — mirror default kolom di prisma/schema.prisma. */
export const DEFAULT_PROFILE = {
  id: "main",
  name: "Sahabat Rutina",
  identityVoice: "Aku adalah orang yang konsisten, disiplin, dan tumbuh setiap hari.",
  dailyMissionTarget: 4,
  createdAt: new Date(0),
  updatedAt: new Date(0),
};

/**
 * Schema readiness — gerbang WAJIB sebelum query yang bergantung pada tabel.
 * Murah setelah proses pertama (memo selamanya); DB sehat = total 1 query.
 */
export function ensureSchemaReady(): Promise<void> {
  return ensureSchema();
}

const g = globalThis as unknown as { __rutinaWalDone?: boolean };

/**
 * WAL persisten: journal_mode tersimpan di header file DB, jadi sekali
 * terpasang semua koneksi berikutnya (pool Prisma termasuk) otomatis WAL.
 * Idempoten — PRAGMA pada DB yang sudah WAL cuma mengembalikan "wal".
 * Sekali per proses (memo globalThis), hanya SQLite lokal.
 */
async function enableWalOnce(): Promise<void> {
  if (g.__rutinaWalDone) return;
  g.__rutinaWalDone = true; // set dululu — kegagalan pragma tidak fatal & tidak diulang
  if (process.env.TURSO_DATABASE_URL) return; // Turso mengelola konkurensi sendiri
  try {
    await db.$queryRawUnsafe("PRAGMA journal_mode=WAL");
  } catch {
    // Bukan fatal — jalur utama tetap benar lewat PRAGMA eksternal sekali.
  }
}

/**
 * Baca profil untuk kebutuhan GET — selalu ada nilainya (tidak pernah null).
 * Create-if-missing: baca dulu, tulis HANYA bila belum ada (instance lain
 * yang menang duluan → P2002 → baca ulang). Kegagalan baca/tulis (mis. tabel
 * Profile tak terpulihkan / token read-only) jatuh ke DEFAULT_PROFILE —
 * nilai default aplikasi yang jujur, bukan data sukses palsu.
 * Dipakai /api/home dan /api/profile.
 */
export async function getProfile() {
  await ensureSchemaReady();
  await enableWalOnce();
  try {
    const existing = await db.profile.findUnique({ where: { id: "main" } });
    if (existing) return existing;
  } catch (e) {
    const { class: errorClass, code } = classifyDbError(e);
    obsBootEvent("boot:profile-read-failed", { errorClass, errorCode: code ?? null });
    return DEFAULT_PROFILE;
  }
  try {
    return await withDbRetry(async () => {
      try {
        return await db.profile.create({ data: { id: "main" } });
      } catch (e) {
        if (!isP2002(e)) throw e;
        // Race antar instance — baris sudah dibuat orang lain: baca ulang.
        return (await db.profile.findUnique({ where: { id: "main" } })) ?? DEFAULT_PROFILE;
      }
    });
  } catch (e) {
    const { class: errorClass, code } = classifyDbError(e);
    obsBootEvent("boot:profile-create-failed", { errorClass, errorCode: code ?? null });
    return DEFAULT_PROFILE;
  }
}

/* ---------------- Katalog referensi: lazy per modul ---------------- */
/*
 * Route pemilik masing-masing katalog memanggil ensure-* saat pertama kali
 * dibuka (memoized sekali per proses oleh once() di catalog-ensure.ts):
 *   /api/quote       → ensureQuoteCatalog   (dipakai juga blok sekunder /api/home)
 *   /api/food-items  → ensureFoodCatalog
 *   /api/stats       → ensureAchievementCatalog
 *   /api/exercises   → ensureExerciseCatalog
 * Kegagalan satu katalog hanya menonaktifkan fitur terkait — tidak menjatuhkan
 * route lain (fault-isolation tetap dipertahankan dari versi sebelumnya).
 */
export {
  ensureQuoteCatalog,
  ensureFoodCatalog,
  ensureAchievementCatalog,
  ensureExerciseCatalog,
} from "@/lib/rutina/catalog-ensure";
