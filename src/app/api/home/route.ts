import { NextResponse } from "next/server";
import { getXpData, computeStreaks, db } from "@/lib/rutina/server";
import { getProfile, ensureSchemaReady, ensureQuoteCatalog } from "@/lib/rutina/boot";
import { evaluateAchievements } from "@/lib/rutina/achievements-eval";
import { withDbRetry } from "@/lib/rutina/db-retry";
import { observeApi } from "@/lib/rutina/obs";
import {
  addDays,
  dayOfWeek,
  daysBetween,
  jakartaDateStr,
  jakartaToday,
  isValidDateStr,
  rangeDays,
  startOfMonth,
  weekStart,
} from "@/lib/rutina/format";

export const dynamic = "force-dynamic";

// Hari acuan untuk indeks kutipan harian (berganti tiap tengah malam WIB)
const QUOTE_EPOCH = "2024-01-01";

/**
 * GET /api/home — jalur utama startup. Prinsip (audit forensik 2026-11-29
 * + perf/critical-first-load):
 *
 * 0. SCHEMA FIRST (urutan baru): ensureSchemaReady() di-AWAIT SEBELUM blok
 *    query data — menutup race P2021 lama (dulu getProfile() memicu self-heal
 *    DI DALAM Promise.all, sementara query habit/XP berjalan paralel terhadap
 *    tabel yang belum selesai dibuat → 500 intermiten pada DB ber-drift).
 *    DB sehat = fast-path 1 query (murah); DB drift = heal dulu, query aman.
 * 1. DATA UTAMA (profil, XP, kebiasaan+log, streak, rekap pekan, arus kas)
 *    diambil PARALEL dalam satu blok — kegagalannya tetap 500 (jujur: Beranda
 *    memang tak bisa ditampilkan tanpa data inti).
 * 2. DATA SEKUNDER (kutipan, draf jurnal, ritus Tutup Hari, sorotan anggaran/
 *    target) diambil best-effort SETELAH blok utama selesai: gagal → bagian
 *    itu null + penanda `degraded` — KARTU SEKUNDER TIDAK BOLEH MENJATUHKAN
 *    BERANDA. Top-up katalog kutipan (lazy, sekali per proses) ikut blok ini.
 * 3. Semua semantik data (streak WIB, jendela log, guard createdAt, rekap
 *    pekan Senin–Minggu) TIDAK berubah dari versi sebelumnya.
 */
export async function GET(req: Request) {
  return observeApi("GET /api/home", async () => {
    try {
      // LAYER 0 — schema readiness SEBELUM query apa pun yang bergantung tabel.
      await ensureSchemaReady();

      const todayStr = jakartaToday();
      // audit B2-H2: ?date= opsional — default hari ini WIB; tanggal sampah → 400
      const dateParam = new URL(req.url).searchParams.get("date");
      const reqDate =
        dateParam === null ? todayStr : isValidDateStr(dateParam) ? dateParam : null;
      if (!reqDate) {
        return NextResponse.json({ error: "Format tanggal tidak valid" }, { status: 400 });
      }
      const dow = dayOfWeek(reqDate);

      // audit B2-H2: jendela log diperlebar agar log tanggal yang diminta tetap termuat
      // (buffer 7 hari di bawah batas lama), tanpa menggeser jendela rekap pekan/bulan
      // audit D-B4: batas bawah 730 hari — ?date= jauh di masa lalu (bug klien /
      // panggilan manual) tak lagi menarik SELURUH riwayat log ke payload beranda.
      const existingStart = addDays(todayStr, -40);
      const floorStart = addDays(todayStr, -730);
      // perbandingan string YYYY-MM-DD (Math.max mengonversi ke Number → NaN)
      const widestStart = reqDate < existingStart ? reqDate : existingStart;
      const logsFrom = addDays(widestStart < floorStart ? widestStart : floorStart, -7);

      const monday = weekStart(todayStr);
      const weekDates = rangeDays(monday, addDays(monday, 6));
      const prevMonday = addDays(monday, -7);
      const prevWeekDates = rangeDays(prevMonday, addDays(prevMonday, 6));
      const monthStart = startOfMonth(todayStr);
      const txSince = monthStart <= monday ? monthStart : monday;

      // ============ BLOK DATA UTAMA — paralel, gagal = 500 ============
      // audit perf: transaction hanya membutuhkan kolom type/amount/date/category
      // (agregasi arus kas + sorotan anggaran) — select 4 kolom, bukan 10;
      // menghemat transfer payload pada DB cloud (Turso) tanpa mengubah semantik.
      const [profile, xpData, habits, streak, weekLogs, weekWorkouts, transactions] =
        await withDbRetry(() =>
          Promise.all([
            getProfile(),
            getXpData(),
            db.habit.findMany({
              where: { archived: false },
              include: {
                logs: { where: { date: { gte: logsFrom, lte: todayStr } } },
              },
              orderBy: { createdAt: "asc" },
            }),
            computeStreaks(),
            db.habitLog.findMany({
              // Hanya log habit aktif — log habit terarsip tidak boleh menggelembungkan missionsDone
              where: {
                status: "done",
                date: { in: [...weekDates, ...prevWeekDates] },
                habit: { archived: false },
              },
            }),
            db.workout.count({ where: { date: { in: weekDates } } }),
            db.transaction.findMany({
              where: { type: { in: ["income", "expense"] }, date: { gte: txSince } },
              select: { type: true, amount: true, date: true, category: true },
            }),
          ])
        );

      // Agenda untuk tanggal yang diminta (bukan selalu hari ini) — audit B2-H2
      const agenda = habits
        .map((h) => ({
          habit: h,
          log: h.logs.find((l) => l.date === reqDate) ?? null,
          // audit B2-H2: scheduled dihitung sungguhan — dow cocok && habit sudah ada
          // sebelum tanggal tsb (bukan konstan true)
          scheduled:
            (h.scheduleType === "daily" || h.daysOfWeek.split(",").map(Number).includes(dow)) &&
            jakartaDateStr(h.createdAt) <= reqDate,
        }))
        .filter((a) => a.scheduled);

      const doneToday = agenda.filter(
        (a) =>
          a.log?.status === "done" ||
          (a.habit.unitTarget !== null && (a.log?.value ?? 0) >= (a.habit.unitTarget ?? Infinity))
      ).length;
      const missions = { done: doneToday, total: agenda.length };

      // ============ Rekap pekan (Senin-Minggu) ============
      const doneByDate = new Map<string, number>();
      weekLogs.forEach((l) => doneByDate.set(l.date, (doneByDate.get(l.date) ?? 0) + 1));

      const habitsByDow = (ds: string) => {
        const d = dayOfWeek(ds);
        // Tanggal lampau: habit yang dibuat setelah tanggal tsb belum dijadwalkan saat itu
        // audit B2-H2: acuan "sekarang" = tanggal yang diminta (?date=), bukan selalu hari ini
        // audit D-M5: bandingkan TANGGAL WIB (jakartaDateStr), bukan timestamp
        // vs tengah malam server-local — habit yang dibuat hari itu juga kini
        // dihitung di rekap pekan, konsisten dengan guard agenda & /api/stats.
        return habits.filter((h) => {
          if (ds < reqDate && jakartaDateStr(h.createdAt) > ds) return false;
          return h.scheduleType === "daily" || h.daysOfWeek.split(",").map(Number).includes(d);
        }).length;
      };
      const missionsDone = weekDates.reduce((acc, s) => acc + (doneByDate.get(s) ?? 0), 0);
      const missionsTotal = weekDates.reduce((acc, s) => acc + habitsByDow(s), 0);
      const prevDone = prevWeekDates.reduce((acc, s) => acc + (doneByDate.get(s) ?? 0), 0);
      const prevTotal = prevWeekDates.reduce((acc, s) => acc + habitsByDow(s), 0);

      // ============ Arus kas ============
      const cashToday = transactions
        .filter((t) => t.date === todayStr)
        .reduce(
          (acc, t) => {
            if (t.type === "income") acc.income += t.amount;
            else acc.expense += t.amount;
            return acc;
          },
          { income: 0, expense: 0 }
        );

      // ============ BLOK DATA SEKUNDER — best-effort, gagal ≠ 500 ============
      // Kartu kutipan / draf jurnal / Tutup Hari / Sorotan bersifat pelengkap:
      // kegagalannya dicatat di `degraded` dan bagian terkait dirender kosong,
      // TIDAK menjatuhkan Beranda (audit forensik: satu tabel katalog hilang
      // tidak boleh membekukan seluruh aplikasi).
      const degraded: string[] = [];
      const [budgetsR, topGoalR, quotesR, journalDraftR, dayCloseCountsR] = await Promise.allSettled([
        db.budget.findMany(),
        db.savingsGoal.findMany({ orderBy: { currentAmount: "desc" } }),
        // Katalog kutipan diinisialisasi LAZY di sini (sekali per proses, lihat
        // boot.ts) — pada DB sehat hanya +1 COUNT murah; pada DB baru katalog
        // terisi pada respons PERTAMA tanpa memblokir blok data utama di atas.
        ensureQuoteCatalog()
          .catch(() => undefined) // gagal top-up ≠ gagal beranda — kutipan kosong saja
          .then(() => db.quote.findMany({ orderBy: { id: "asc" } })),
        db.journalEntry.findMany({ orderBy: { updatedAt: "desc" }, take: 1 }),
        reqDate === todayStr
          ? Promise.all([
              db.transaction.count({ where: { date: reqDate } }),
              // createdAt disimpan UTC — jendela hari WIB = UTC+7
              db.journalEntry.count({
                where: {
                  createdAt: {
                    gte: new Date(`${reqDate}T00:00:00+07:00`),
                    lt: new Date(`${addDays(reqDate, 1)}T00:00:00+07:00`),
                  },
                },
              }),
            ])
          : Promise.resolve(null),
      ]);
      if (budgetsR.status === "rejected") degraded.push("budgets");
      if (topGoalR.status === "rejected") degraded.push("goals");
      if (quotesR.status === "rejected") degraded.push("quote");
      if (journalDraftR.status === "rejected") degraded.push("journal");
      if (dayCloseCountsR.status === "rejected") degraded.push("day-close");

      const budgets = budgetsR.status === "fulfilled" ? budgetsR.value : [];
      const topGoal =
        topGoalR.status === "fulfilled" ? (topGoalR.value[0] ?? null) : null;
      const quotes = quotesR.status === "fulfilled" ? quotesR.value : [];
      const journalDraftHint =
        journalDraftR.status === "fulfilled" ? (journalDraftR.value[0] ?? null) : null;
      const dayCloseCounts =
        dayCloseCountsR.status === "fulfilled" ? dayCloseCountsR.value : null;

      // ============ Piala: evaluator (backlog §6 piala#0) ============
      // Best-effort & hanya untuk tanggal hari ini WIB (membuka piala untuk
      // "hari lampau" yang diminta ?date= salah semantik — milestone dihitung
      // saat pengguna benar-benar berada di hari itu). Evaluator menelan
      // kegagalannya sendiri (return []) dan menulis idempoten.
      const newlyUnlocked = reqDate === todayStr ? await evaluateAchievements() : [];

      // ============ Sorotan Hari Ini ============
      let highlight: { kind: string; title: string; description: string; icon: string } | null = null;
      if (missions.total > 0 && missions.done === missions.total) {
        highlight = {
          kind: "bonus",
          title: "Semua misi tuntas!",
          description: "Bonus harian terkunci. Waktunya istirahat yang layak.",
          icon: "party-popper",
        };
      } else if (streak.current >= 2 && doneToday === 0) {
        highlight = {
          kind: "streak",
          title: `Streak ${streak.current} hari menunggumu`,
          description: "Selesaikan satu misi saja hari ini agar runtun tidak terputus.",
          icon: "flame",
        };
      } else {
        const monthSpend = new Map<string, number>();
        transactions
          .filter((t) => t.type === "expense" && t.date >= monthStart && t.date <= todayStr)
          .forEach((t) => monthSpend.set(t.category, (monthSpend.get(t.category) ?? 0) + t.amount));
        const near = budgets
          .map((b) => ({ ...b, spent: monthSpend.get(b.category) ?? 0 }))
          // audit B2-M3: limit 0 → persentase tak bermakna (div/0), kategori dilewati
          .filter((b) => b.monthlyLimit > 0 && b.spent >= b.monthlyLimit * 0.75)
          .sort((a, b) => b.spent / b.monthlyLimit - a.spent / a.monthlyLimit)[0];
        if (near) {
          highlight = {
            kind: "budget",
            title: `Anggaran ${near.category} terpakai ${Math.round((near.spent / near.monthlyLimit) * 100)}%`,
            description: `Sisa ruang bulan ini: Rp ${(near.monthlyLimit - near.spent).toLocaleString("id-ID")}.`,
            icon: "wallet",
          };
        } else if (topGoal && topGoal.targetAmount > 0) {
          // audit B2-M3: target 0 → persentase tak terdefinisi, sorotan goal dilewati
          highlight = {
            kind: "goal",
            title: `${topGoal.name}: ${Math.round((topGoal.currentAmount / topGoal.targetAmount) * 100)}% tercapai`,
            description: "Alokasikan sebagian arus masuk hari ini untuk mempercepat tujuan.",
            icon: "piggy-bank",
          };
        }
      }

      // ============ Quote ============
      let quote: (typeof quotes)[number] | null = null;
      if (quotes.length > 0) {
        // Indeks hari stabil mengikuti tanggal WIB, bukan timestamp UTC mentah
        const dayIndex =
          ((daysBetween(QUOTE_EPOCH, todayStr) % quotes.length) + quotes.length) % quotes.length;
        quote = quotes[dayIndex];
      }

      // ============ Ritual "Tutup Hari" (Jaga Catatan) ============
      // Hanya untuk hari ini WIB — tanggal lampau bukan ritual, hari esok belum ada.
      // Tiga ketukan sebelum tidur: misi, kas, satu kalimat refleksi.
      let dayClose: {
        financeLogged: boolean;
        journalLogged: boolean;
        habitsRemaining: number;
        habitsTotal: number;
        closed: boolean;
      } | null = null;
      if (dayCloseCounts) {
        const [txCount, journalCount] = dayCloseCounts;
        const habitsRemaining = missions.total - missions.done;
        dayClose = {
          financeLogged: txCount > 0,
          journalLogged: journalCount > 0,
          habitsRemaining,
          habitsTotal: missions.total,
          closed:
            txCount > 0 && journalCount > 0 && missions.total > 0 && habitsRemaining === 0,
        };
      }

      return NextResponse.json({
        profile,
        today: todayStr,
        missions,
        xp: xpData.xp,
        level: xpData.level,
        levelProgress: xpData.levelProgress,
        streak,
        agenda,
        highlight,
        weekRecap: {
          label: "Pekan ini",
          missionsDone,
          missionsTotal,
          workouts: weekWorkouts,
          spent: transactions
            .filter((t) => t.type === "expense" && weekDates.includes(t.date))
            .reduce((a, t) => a + t.amount, 0),
          income: transactions
            .filter((t) => t.type === "income" && weekDates.includes(t.date))
            .reduce((a, t) => a + t.amount, 0),
          prevDone,
          prevTotal,
        },
        weekCashflow: weekDates.map((ds) => ({
          date: ds,
          income: transactions
            .filter((t) => t.type === "income" && t.date === ds)
            .reduce((a, t) => a + t.amount, 0),
          expense: transactions
            .filter((t) => t.type === "expense" && t.date === ds)
            .reduce((a, t) => a + t.amount, 0),
        })),
        cashflowToday: cashToday,
        quote,
        journalDraftHint,
        dayClose,
        // Piala yang BARU terbuka pada payload ini (kosong/tak ada = tidak ada yang baru);
        // klien memunculkan stempel SavePop kind "piala" sekali per piala per sesi.
        ...(newlyUnlocked.length > 0 ? { newlyUnlocked } : {}),
        // Penanda jujur bagian sekunder yang gagal (array kosong di jalur normal).
        ...(degraded.length > 0 ? { degraded } : {}),
      });
    } catch (e) {
      console.error("home error", e);
      return NextResponse.json({ error: "Gagal memuat beranda" }, { status: 500 });
    }
  });
}
