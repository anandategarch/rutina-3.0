import { db, computeStreaks, getXpData } from "@/lib/rutina/server";
import { ACHIEVEMENT_CATALOG } from "@/lib/rutina/achievement-catalog";
import { addDays, jakartaToday } from "@/lib/rutina/format";

/**
 * Evaluator piala (backlog §6 piala#0) — bagian yang lama HILANG: katalog dan
 * stempel visual Koleksi Piala sudah siap, tetapi tidak ada satu pun jalur
 * kode yang menulis `unlockedAt` (selain reset/import), sehingga koleksi
 * selalu 0/9. Fungsi ini menghitung kriteria dari data nyata lalu membuka
 * piala yang memenuhinya.
 *
 * Kriteria per katalog (achievement-catalog.ts — sumber acuan):
 * - first-habit  : habit pertama dibuat (termasuk yang diarsipkan)
 * - streak-7     : runtun terpanjang (server computeStreaks.best) >= 7 hari
 * - workout-10   : >= 10 sesi latihan tercatat
 * - xp-500       : >= 500 XP (formula XP server computeXp)
 * - journal-5    : >= 5 entri jurnal
 * - saver-1jt    : total setoran tabungan (jumlah currentAmount semua tujuan) >= Rp1.000.000
 * - streak-30    : runtun terpanjang >= 30 hari
 * - habit-master : >= 100 hari misi "done" total (semua habit, termasuk arsip)
 * - checkin-30   : check-in harian 30 hari berturut-turut (run terpanjang tanggal unik)
 *
 * Keputusan desain yang tercatat (docs/DESIGN.md §6):
 * - Evaluasi PASIF: dijalankan di GET /api/home (hanya hari ini WIB, cache
 *   TTL 30 dtk per proses) dan GET /api/stats (selalu segar) — piala yang
 *   sifatnya milestone (streak, XP) terbuka meski pengguna tidak sedang
 *   melakukan aksi apa pun. Tulis bersifat progres pengguna (unlockedAt),
 *   bukan mutasi sisi klien — jalur GET yang menulis adalah kompromi yang
 *   dianggap layak: idempoten, kondisional (unlockedAt: null), dan murah.
 * - Race dua request paralel aman: updateMany WHERE unlockedAt IS NULL —
 *   hanya request yang benar-benar membuka yang count-nya > 0 dan mengembalikannya.
 * - Semua kegagalan ditelan (return []) — piala adalah bumbu; tidak boleh
 *   membuat Beranda/Statistik gagal.
 */

export type NewlyUnlocked = {
  key: string;
  title: string;
  description: string;
  icon: string;
};

/** Run terpanjang tanggal berturut-turut (YYYY-MM-DD, sudah terurut naik). */
function longestRun(dates: string[]): number {
  let best = 0;
  let run = 0;
  let prev: string | null = null;
  for (const d of dates) {
    if (prev && addDays(prev, 1) === d) run++;
    else run = 1;
    best = Math.max(best, run);
    prev = d;
  }
  return best;
}

// Cache evaluasi per-proses: GET /api/home menembak tiap refetch (staleTime
// 15 dtk, invalidasi tiap mutasi) — cukup segar 30 dtk; piala memang reward
// lambat, dan GET /api/stats tetap evaluasi segar saat layar dibuka.
const EVAL_TTL_MS = 30_000;
const g = globalThis as unknown as { __rutinaTrophyLastEval?: number };

export async function evaluateAchievements(): Promise<NewlyUnlocked[]> {
  try {
    const last = g.__rutinaTrophyLastEval ?? 0;
    if (Date.now() - last < EVAL_TTL_MS) return [];
    g.__rutinaTrophyLastEval = Date.now();

    const [habitCount, doneLogCount, workoutCount, journalCount, checkinRows, savingsSum, streak, xpData] =
      await Promise.all([
        db.habit.count(),
        db.habitLog.count({ where: { status: "done" } }),
        db.workout.count(),
        db.journalEntry.count(),
        db.checkIn.findMany({ select: { date: true }, distinct: ["date"] }),
        db.savingsGoal.aggregate({ _sum: { currentAmount: true } }),
        computeStreaks(),
        getXpData(),
      ]);

    const satisfied: Record<string, boolean> = {
      "first-habit": habitCount >= 1,
      "streak-7": streak.best >= 7,
      "workout-10": workoutCount >= 10,
      "xp-500": xpData.xp >= 500,
      "journal-5": journalCount >= 5,
      "saver-1jt": (savingsSum._sum.currentAmount ?? 0) >= 1_000_000,
      "streak-30": streak.best >= 30,
      "habit-master": doneLogCount >= 100,
      "checkin-30": longestRun(checkinRows.map((r) => r.date).sort()) >= 30,
    };

    const nowStr = jakartaToday();
    const newly: NewlyUnlocked[] = [];
    for (const def of ACHIEVEMENT_CATALOG) {
      if (!satisfied[def.key]) continue;
      const r = await db.achievement.updateMany({
        where: { key: def.key, unlockedAt: null },
        data: { unlockedAt: nowStr },
      });
      if (r.count > 0) {
        newly.push({ key: def.key, title: def.title, description: def.description, icon: def.icon });
      }
    }
    return newly;
  } catch {
    // Evaluator tidak boleh menjatuhkan Beranda/Statistik — senyap saja.
    return [];
  }
}
