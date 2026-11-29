import { db } from "@/lib/db";
import { withDbRetry } from "@/lib/rutina/db-retry";
import {
  ensureAchievementCatalog,
  ensureExerciseCatalog,
  ensureFoodCatalog,
  ensureQuoteCatalog,
  isP2002,
} from "@/lib/rutina/catalog-ensure";
import { ensureSchema } from "@/lib/rutina/schema-ensure";
import { classifyDbError, obsBootEvent } from "@/lib/rutina/obs";

/**
 * ensureBootData — satu gerbang data boot, kini TAHAN-CACAT (fault-isolated).
 *
 * SEJARAH INSIDEN (forensik 2026-11-29): produksi Vercel+Turso 500 deterministik
 * di SEMUA route yang meng-await fungsi ini — Prisma P2021 "table Quote does not
 * exist" dari ensureQuoteCatalog, dilempar ke seluruh aplikasi. Satu tabel
 * katalog yang hilang membuat Beranda/Statistik/Kebiasaan/Profil/Kutipan/
 * Latihan/Saran-makanan SEMUanya mati → infinite loading + "Ada kendala memuat
 * data" + siklus auto-retry yang tak pernah pulih.
 *
 * Desain baru (perbaikan permanen):
 * 1. LAYER 1 — ensureSchema(): self-heal DDL aditif (CREATE TABLE IF NOT EXISTS
 *    + ALTER TABLE ADD COLUMN) MEMPERBAIKI drift skema produksi secara otomatis
 *    pada request pertama setelah deploy. Murni aditif; tanpa drop/reset.
 * 2. LAYER 2 — profil default: create-if-missing; kegagalan non-P2002 dicatat
 *    dan DITOLERANSI (getProfile jatuh ke DEFAULT_PROFILE yang jujur).
 * 3. LAYER 3 — katalog referensi: SETIAP ensure berjalan MANDIRI; kegagalan
 *    satu katalog (mis. token read-only / drift yang tak terpulihkan) hanya
 *    menonaktifkan fitur terkait — tidak menjatuhkan route lain.
 * 4. Tetap single-flight per proses (globalThis, kebal HMR); langkah yang
 *    berhasil di-memo oleh once() di catalog-ensure.
 *
 * ensureBootData kini TIDAK melempar untuk kegagalan data-boot; kesalahan
 * koneksi DB yang sesungguhnya tetap terjadi di query route masing-masing
 * (dipetakan 500 oleh handler route — jujur, bukan disembunyikan).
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
 * WAL persisten: journal_mode tersimpan di header file DB, jadi sekali
 * terpasang semua koneksi berikutnya (pool Prisma termasuk) otomatis WAL.
 * Idempoten — PRAGMA pada DB yang sudah WAL cuma mengembalikan "wal".
 */
async function enableWalIfLocalSqlite(): Promise<void> {
  if (process.env.TURSO_DATABASE_URL) return; // Turso mengelola konkurensi sendiri
  try {
    await db.$queryRawUnsafe("PRAGMA journal_mode=WAL");
  } catch {
    // Bukan fatal — jalur utama tetap benar lewat PRAGMA eksternal sekali.
  }
}

async function runBootData(): Promise<void> {
  await enableWalIfLocalSqlite();

  // LAYER 1 — self-heal skema (additif; tidak pernah throw; lihat schema-ensure).
  await ensureSchema();

  // LAYER 2 — profil default: create-if-missing. P2002 = sudah dibuat proses/
  // instance lain → sukses. Kegagalan lain (mis. read-only) dicatat — getProfile
  // punya fallback DEFAULT_PROFILE sehingga Beranda tetap tampil.
  try {
    await withDbRetry(async () => {
      try {
        await db.profile.create({ data: { id: "main" } });
      } catch (e) {
        if (!isP2002(e)) throw e;
      }
    });
  } catch (e) {
    const { class: errorClass, code } = classifyDbError(e);
    obsBootEvent("boot:profile-create-failed", { errorClass, errorCode: code ?? null });
  }

  // LAYER 3 — katalog referensi: MANDIRI per katalog. Urutan tetap berurutan
  // (satu penulis pada satu waktu di DB lokal), namun kegagalan satu langkah
  // tidak lagi membatalkan langkah berikutnya.
  const catalogs: Array<[string, () => Promise<number>]> = [
    ["quote", ensureQuoteCatalog],
    ["food", ensureFoodCatalog],
    ["achievement", ensureAchievementCatalog],
    ["exercise", ensureExerciseCatalog],
  ];
  for (const [name, ensure] of catalogs) {
    try {
      await withDbRetry(ensure);
    } catch (e) {
      const { class: errorClass, code } = classifyDbError(e);
      obsBootEvent("boot:catalog-failed", { catalog: name, errorClass, errorCode: code ?? null });
      // Jangan lempar — katalog lain tetap diupayakan, route tetap melayani bacaan.
    }
  }
}

const g = globalThis as unknown as { __rutinaBoot?: Promise<void> };

/** Await di awal SETIAP route GET — murah setelah boot pertama (memoized). */
export function ensureBootData(): Promise<void> {
  g.__rutinaBoot ??= runBootData();
  return g.__rutinaBoot;
}

/**
 * Baca profil untuk kebutuhan GET — selalu ada nilainya (tidak pernah null,
 * tidak pernah menulis). Kegagalan baca (mis. tabel Profile tak terpulihkan)
 * jatuh ke DEFAULT_PROFILE — nilai default aplikasi yang jujur, bukan data
 * sukses palsu. Dipakai /api/home dan /api/profile.
 */
export async function getProfile() {
  await ensureBootData();
  try {
    const profile = await db.profile.findUnique({ where: { id: "main" } });
    return profile ?? DEFAULT_PROFILE;
  } catch (e) {
    const { class: errorClass, code } = classifyDbError(e);
    obsBootEvent("boot:profile-read-failed", { errorClass, errorCode: code ?? null });
    return DEFAULT_PROFILE;
  }
}
