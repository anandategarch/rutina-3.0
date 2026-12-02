"use client";

import * as React from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { CountUp } from "@/components/rutina/count-up";
import { burstCelebration } from "@/components/rutina/celebrate-burst";
import { announceNewTrophies } from "@/lib/rutina/trophy-announce";
import { motion } from "framer-motion";
import {
  Flame,
  Target,
  Check,
  Plus,
  ArchiveRestore,
  NotebookText,
  BarChart3,
  ChevronRight,
  Quote as QuoteIcon,
  BookmarkPlus,
  Wallet,
  PartyPopper,
  CircleCheck,
  Share2,
  MoonStar,
  BadgeCheck,
  AlertTriangle,
  Sunrise,
  Sun,
  Clock,
  Activity,
} from "lucide-react";
import { toast } from "@/lib/rutina/notify";
import { celebrate } from "@/components/rutina/save-pop";
import { useRutinaStore } from "@/store/rutina";
import { rutinaApi } from "@/lib/rutina/api";
import {
  greeting,
  formatDateID,
  formatDayMonth,
  dayName,
  addDays,
  todayStr,
  formatRupiah,
  parseDateStr,
  weekStart,
} from "@/lib/rutina/format";
import { SectionCard, Pill, EmptyState, ShowAllToggle } from "@/components/rutina/primitives";
import { FieldError } from "@/components/rutina/sheets/field-error";
import { DateStamp, SealCheck, ReceiptDoodle, LeafBookmark } from "@/components/rutina/editorial";
import { LoadErrorState } from "@/components/rutina/load-error-state";
import { DailyFocusHero } from "@/components/rutina/daily-focus-hero";
import { invalidateAfterMutation } from "@/lib/rutina/queries";
import { IlloSproutMission } from "@/components/rutina/illustrations";
import { habitIcon, habitColor } from "@/components/rutina/habit-icons";
import {
  CLAY,
  DeltaBadge,
  HeatGrid,
  MetricBar,
  MiniBars,
  NEUTRAL,
  SAGE,
  Sparkline,
} from "@/components/rutina/charts";
import type { HomePayload, Habit } from "@/types/rutina";
import { cn } from "@/lib/utils";

const HIGHLIGHT_ICON: Record<string, React.ElementType> = {
  flame: Flame,
  wallet: Wallet,
  "piggy-bank": Wallet,
  "party-popper": PartyPopper,
};

// Sumber kebenaran XP ada di server (levelFromXp): 1 level = 500 XP.
const XP_PER_LEVEL = 500;

// Progressive disclosure agenda (ux-guidelines #84, #115): preview daftar
// dibatasi maks 6 item (maks 3 per kelompok waktu); sisanya via tombol
// "Lihat semua (X)" — mission ring & hitungan selesai tetap pakai data penuh.
const AGENDA_PREVIEW_TOTAL = 6;
const AGENDA_PREVIEW_PER_GROUP = 3;

/**
 * Predikat tunggal "misi selesai" — dipakai bersama oleh hitungan selesai
 * hero, ring misi, dan baris agenda. Satu definisi agar ketiganya tidak
 * bisa saling mendahului (mis. selisih perlakuan `unitTarget` null vs 0)
 * — audit visual 3.0: konsistensi kejujuran data lintas tile.
 */
function isMissionDone(
  habit: { unitTarget: number | null },
  log: { status?: string; value?: number | null } | null
): boolean {
  return (
    log?.status === "done" ||
    (habit.unitTarget !== null && (log?.value ?? 0) >= (habit.unitTarget ?? Infinity))
  );
}

// Stempel milestone streak (spec editorial C): mark progress nyata dari
// d.streak.current — 3/7/14/30 hari. Semua angka berasal dari data.
const STREAK_STAMPS = [3, 7, 14, 30] as const;

// Ikon kelompok waktu agenda — timeline planner (Sunrise/Sun/MoonStar/Clock).
const GROUP_ICON: Record<string, React.ElementType> = {
  morning: Sunrise,
  afternoon: Sun,
  evening: MoonStar,
  anytime: Clock,
};

export default function HomeScreen() {
  const qc = useQueryClient();
  const setQuickAction = useRutinaStore((s) => s.setQuickAction);
  const setPage = useRutinaStore((s) => s.setPage);
  const openTransactionSheet = useRutinaStore((s) => s.openTransactionSheet);
  const openJournalSheet = useRutinaStore((s) => s.openJournalSheet);

  // ux-guidelines #84 & #115 (progressive disclosure): kembalikan agenda ke
  // mode preview saat payload baru datang, agar daftar tak meledak jadi 20 baris.
  const [showAllAgenda, setShowAllAgenda] = React.useState(false);
  // Galat simpan kutipan refleksi INLINE di kartu (bukan toast) — ux#138.
  const [quoteError, setQuoteError] = React.useState<string | null>(null);

  const { data, isLoading, isError, error: homeError, refetch, isSuccess: homeSuccess } = useQuery({
    // Beranda selalu hari ini WIB — pemilih tanggal & progres tabungan dihapus
    // (permintaan produk): agenda ringkas fokus "hari ini", intensitas misi
    // tetap rolling 7 hari dari payload.
    queryKey: ["home"],
    queryFn: () => rutinaApi.home(),
  });

  // Data pendukung visual (cache dibagikan dengan layar Statistik/Keuangan) —
  // perf/critical-first-load: DIMUNDURKAN sampai query home settle. Dulu 4 GET
  // (home+stats+budgets+goals) ditembakkan serentak saat first visit → server
  // cold start memproses 5 route API sekaligus (termasuk habits prefetch) dan
  // burst tersebut memperlambat data UTAMA Beranda sendiri. Kini:
  //   1. /api/home jalan sendirian lebih dulu (jalur kritis);
  //   2. stats/budgets/goals baru ditembakkan saat home sudah berhasil —
  //      skeleton bagian grafik/kartu terkait tetap tampil di antaranya;
  //   3. kegagalan home → state error jelas (tidak pernah loading abadi),
  //      query sekunder tidak berjalan sampai retry berhasil.
  // Dedup: React Query meng-cache per queryKey — navigasi/remount tidak
  // menembak ulang selama staleTime 15 dtk; ["stats"] dibagi dengan layar
  // Statistik (prefetch idle app-shell untuk ["habits"] tetap berlaku).
  const secondaryEnabled = homeSuccess;
  const statsQuery = useQuery({
    queryKey: ["stats"],
    queryFn: rutinaApi.stats,
    enabled: secondaryEnabled,
  });
  const budgetsQuery = useQuery({
    queryKey: ["budgets"],
    queryFn: rutinaApi.budgets,
    enabled: secondaryEnabled,
  });
  // permintaan produk: ring "Progres tabungan" dihapus dari Beranda —
  // progres tujuan cukup dilihat di tab Keuangan (kartu Tujuan Tabungan),
  // sehingga query goals tidak lagi dibutuhkan di layar ini.

  // Scroll dalam-halaman untuk CTA Daily Focus Hero — hormati
  // prefers-reduced-motion (auto alih-alih smooth saat pengguna meminta minim
  // gerak). Target berupa section existing di layar yang sama (agenda &
  // ritual Tutup Hari) — tidak membuat alur navigasi baru.
  const scrollToSection = React.useCallback((id: string) => {
    const el = document.getElementById(id);
    if (!el) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
    // Fokus pindah ke section agar pengguna keyboard ikut diarahkan.
    el.focus({ preventScroll: true });
  }, []);

  // ===== Celebrasi momen besar (burst daun anime.js) — transisi, bukan lampu =====
  // Hanya menyala saat nilai BERUBAH melewati ambang (bukan saat muat pertama
  // yang memang sudah di atas ambang): (1) semua misi hari ini tuntas,
  // (2) stempel streak baru (3/7/14/30) tercapai, (3) Tutup Hari emas.
  // Nilai sebelumnya hidup di ref — remount layar tidak memicu ulang.
  const celebrateRef = React.useRef<{ missionsDone: number | null; streak: number | null; closed: boolean | null }>({
    missionsDone: null,
    streak: null,
    closed: null,
  });
  React.useEffect(() => {
    const payload = data as HomePayload | undefined;
    if (!payload) return;
    const p = celebrateRef.current;
    const missionsDone = payload.missions.done;
    const missionsTotal = payload.missions.total;
    const streak = payload.streak.current;
    const closed = !!payload.dayClose?.closed;
    if (
      p.missionsDone !== null &&
      missionsTotal > 0 &&
      missionsDone >= missionsTotal &&
      p.missionsDone < missionsTotal
    ) {
      void burstCelebration();
    } else if (
      p.streak !== null &&
      streak > p.streak &&
      STREAK_STAMPS.includes(streak as (typeof STREAK_STAMPS)[number])
    ) {
      void burstCelebration();
    } else if (p.closed === false && closed) {
      void burstCelebration();
    }
    // 4) Piala baru dari evaluator server — stempel SavePop kind "piala" + burst
    // (dedup per piala per sesi di trophy-announce, aman dari refetch berulang).
    announceNewTrophies(payload.newlyUnlocked);
    celebrateRef.current = { missionsDone, streak, closed };
  }, [data]);

  // Temuan audit PR#4-C: chip "misi berikutnya" di hero dicari dari agenda
  // PENUH, tapi preview daftar dibatasi kuota (6 item, 3 per kelompok) — chip
  // bisa menunjuk misi yang TIDAK terlihat. Sekarang chip mengekspansi daftar
  // lalu mengarahkan pengguna LANGSUNG ke baris misi: scroll + fokus programatik
  // (elemen baris diberi tabIndex={-1} agar benar-benar dapat menerima fokus).
  // Ekspansi via state → baris baru render dulu → effect berikutnya yang scroll.
  const [focusHabitId, setFocusHabitId] = React.useState<string | null>(null);
  const goToMission = React.useCallback((habitId: string) => {
    setShowAllAgenda(true);
    setFocusHabitId(habitId);
  }, []);
  React.useEffect(() => {
    if (!focusHabitId) return;
    const el = document.getElementById(`agenda-row-${focusHabitId}`);
    if (!el) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "center" });
    el.focus({ preventScroll: true });
    setFocusHabitId(null);
  }, [focusHabitId, showAllAgenda]);

  const checkMutation = useMutation({
    // Tanggal aktif selalu "hari ini" dari payload — mutasi hanya bisa dipicu
    // dari baris agenda yang render setelah data tersedia.
    mutationFn: ({ id, value }: { id: string; value?: number }) =>
      rutinaApi.checkHabit(id, data?.today ?? todayStr(), value),
    onMutate: async ({ id, value }) => {
      await qc.cancelQueries({ queryKey: ["home"] });
      const prev = qc.getQueryData<HomePayload>(["home"]);
      // Optimistic: toggle log hari ini di payload home
      qc.setQueryData<HomePayload>(["home"], (old) => {
        if (!old) return old;
        return {
          ...old,
          agenda: old.agenda.map((a) => {
            if (a.habit.id !== id) return a;
            const logs = [...(a.habit.logs ?? [])];
            const idx = logs.findIndex((l) => l.date === old.today);
            if (idx >= 0) {
              const existing = logs[idx];
              if (
                a.habit.unitTarget !== null &&
                typeof value === "number" &&
                value > 0 &&
                (existing.value ?? 0) < value
              ) {
                logs[idx] = { ...existing, value, status: "done", note: null };
              } else {
                logs.splice(idx, 1);
              }
            } else {
              const nextValue =
                a.habit.unitTarget !== null
                  ? typeof value === "number" && value > 0
                    ? value
                    : a.habit.unitTarget
                  : null;
              logs.push({
                id: `optimistic-${a.habit.id}`,
                habitId: a.habit.id,
                date: old.today,
                status: "done",
                value: nextValue,
                note: null,
              });
            }
            const dayLog = logs.find((l) => l.date === old.today) ?? null;
            return {
              ...a,
              habit: { ...a.habit, logs },
              log: dayLog,
            };
          }),
        };
      });
      return { prev };
    },
    onError: (e: Error, _vars, ctx) => {
      if (ctx?.prev) qc.setQueryData(["home"], ctx.prev);
      toast.error(e.message);
    },
    onSettled: () => {
      // audit 1-b P2: helper tunggal — ikut mengosongkan day-detail (Stats).
      invalidateAfterMutation(qc, ["habits"]);
    },
  });

  const saveQuoteMutation = useMutation({
    mutationFn: (payload: { text: string; author: string }) =>
      rutinaApi.createJournal({
        title: "Kutipan hari ini",
        content: `"${payload.text}" — ${payload.author}`,
        folder: "Sorotan",
        mood: null,
      }),
    onSuccess: () => {
      // audit D-M3: entri jurnal baru menambah XP +15 dan menandai refleksi
      // selesai di Tutup Hari — home & stats wajib segar (invarian
      // invalidateAfterMutation: selalu home + stats + kunci modul).
      invalidateAfterMutation(qc, ["journal"]);
      celebrate({ title: "Kutipan disimpan ke Jurnal", tone: "writer" });
    },
    onError: (e: Error) => setQuoteError(e.message),
  });

  // ===== Data visual turunan (read-only, tidak mengubah perilaku) =====
  // Di-memo-kan agar peta/sort hanya dihitung ulang saat payload/query berubah.
  // Diletakkan sebelum early-return supaya urutan hook tetap konsisten di semua cabang render.
  const {
    stripDays,
    xpToNextLevel,
    activityByDate,
    streakSpark,
    weekBars,
    todayBarIdx,
    workoutDelta,
    saldoSpark,
    cashflowBars,
    cashflowTodayIdx,
    topBudget,
  } = React.useMemo(() => {
    const dd = data as HomePayload | undefined;
    // rolling 7 hari berakhir hari ini
    const stripDays: string[] = dd ? Array.from({ length: 7 }, (_, i) => addDays(dd.today, i - 6)) : [];
    const activityByDate = new Map(
      (statsQuery.data?.activityCalendar ?? []).map((a) => [a.date, a.habitsDone])
    );
    const streakSpark = stripDays.map((ds) => activityByDate.get(ds) ?? 0);
    const monday = dd ? weekStart(dd.today) : null;
    const weekDates: string[] = monday ? Array.from({ length: 7 }, (_, i) => addDays(monday, i)) : [];
    const weekBars = weekDates.map((ds) => ({
      label: dayName(ds, true),
      value: activityByDate.get(ds) ?? 0,
      alt: activityByDate.get(addDays(ds, -7)) ?? 0,
    }));
    const todayBarIdx = dd ? weekDates.indexOf(dd.today) : -1;
    const weeklyWorkouts = statsQuery.data?.fitness.weeklyWorkouts ?? [];
    const workoutDelta =
      weeklyWorkouts.length >= 2
        ? weeklyWorkouts[weeklyWorkouts.length - 1].sessions - weeklyWorkouts[weeklyWorkouts.length - 2].sessions
        : null;
    // Sparkline mini tile Saldo: pengeluaran harian 14 hari (data stats sudah di-fetch,
    // field dailyExpenseHeat sebelumnya tidak pernah dirender)
    const saldoSpark = (statsQuery.data?.finance.dailyExpenseHeat ?? []).slice(-14).map((x) => x.amount);
    // Grafik arus kas 7 hari (field weekCashflow dari payload home — kini divisualkan)
    const cashflowBars = (data?.weekCashflow ?? []).map((c) => ({
      label: dayName(c.date, true),
      value: c.expense,
      alt: c.income,
    }));
    const cashflowTodayIdx = (data?.weekCashflow ?? []).findIndex((c) => c.date === data?.today);
    return {
      stripDays,
      xpToNextLevel: XP_PER_LEVEL - ((dd?.xp ?? 0) % XP_PER_LEVEL),
      activityByDate,
      streakSpark,
      weekBars,
      todayBarIdx,
      workoutDelta,
      saldoSpark,
      cashflowBars,
      cashflowTodayIdx,
      topBudget: [...(budgetsQuery.data?.budgets ?? [])]
        .filter((b) => b.monthlyLimit > 0)
        .sort((a, b) => (b.spent ?? 0) / b.monthlyLimit - (a.spent ?? 0) / a.monthlyLimit)[0],
    };
    // Rolling 7 hari memakai dd.today dari payload — hitungan kalender
    // mengikuti data, bukan state tanggal lokal.
  }, [data, statsQuery.data, budgetsQuery.data]);

  if (isError && !data) {
    return (
      <div className="px-4 pt-[max(4rem,env(safe-area-inset-top))]">
        <LoadErrorState
          onRetry={() => refetch()}
          error={homeError}
          tone="garden"
        />
      </div>
    );
  }

  if (isLoading || !data) {
    return <HomeSkeleton />;
  }

  const d = data as HomePayload;
  const profile = d.profile;
  // Agenda selalu "hari ini" (WIB) — filter jadwal dw-hari sesuai hari ini.
  const agenda = d.agenda.filter(
    (a) =>
      a.habit.scheduleType === "daily" ||
      a.habit.daysOfWeek.split(",").map(Number).includes(parseDateStr(d.today).getDay())
  );
  // Log milik hari ini (payload server menyertakan `log` untuk tanggal diminta)
  const dayLogOf = (a: (typeof agenda)[number]) =>
    a.habit.logs?.find((l) => l.date === d.today) ?? null;
  const doneForSelected = agenda.filter((a) => isMissionDone(a.habit, dayLogOf(a))).length;

  const grouped: Record<string, typeof agenda> = { morning: [], afternoon: [], evening: [], anytime: [] };
  agenda.forEach((a) => grouped[a.habit.timeOfDay]?.push(a));
  const groupLabels: { key: string; label: string }[] = [
    { key: "morning", label: "Pagi" },
    { key: "afternoon", label: "Siang" },
    { key: "evening", label: "Malam" },
    { key: "anytime", label: "Kapan saja" },
  ];

  // Preview daftar untuk render saja (ux-guidelines #84, #115): saat collapsed
  // dibatasi kuota total & per kelompok (urutan Pagi→Siang→Malam→Kapan saja),
  // saat expanded tampilkan semua. `agenda` & `grouped` penuh tetap dipakai
  // ring misi / done count / server missions.
  let agendaQuota = AGENDA_PREVIEW_TOTAL;
  const agendaPreviewGroups = groupLabels
    .map((g) => {
      const all: typeof agenda = grouped[g.key] ?? [];
      if (showAllAgenda) return { ...g, items: all };
      const take = Math.min(all.length, AGENDA_PREVIEW_PER_GROUP, Math.max(0, agendaQuota));
      agendaQuota -= take;
      return { ...g, items: all.slice(0, take) };
    })
    .filter((group) => group.items.length > 0);

  const HighlightIcon = d.highlight ? HIGHLIGHT_ICON[d.highlight.icon] ?? Flame : Flame;
  // Sorotan: emas penuh HANYA untuk momen rayakan (bonus/streak) — §1a gold
  // = achievement/milestone SAJA. Anggaran (peringatan) & sasaran (tujuan)
  // pakai kartu netral dengan aksen semantik masing-masing (clay = risiko,
  // vault = uang) — kartu peringatan tak boleh terlihat seperti selebrasi,
  // dan tak boleh menyaingi LivingGarden sebagai focal point.
  const highlightCelebrate = d.highlight?.kind === "bonus" || d.highlight?.kind === "streak";
  const highlightChip = highlightCelebrate
    ? "bg-white/20 text-white"
    : d.highlight?.kind === "budget"
      ? "bg-clay-soft text-clay-deep"
      : "bg-vault-soft text-vault-deep";

  // Misi berikutnya untuk Daily Focus Hero: item agenda pertama (urutan
  // Pagi→Siang→Malam→Kapan saja) yang belum selesai menurut log hari ini.
  // Daftar agenda kecil (≤ belasan item) — pencarian linear per render murah;
  // useMemo tidak perlu (menghindari deps dayLogOf yang re-created tiap render).
  const isNextMissionDone = (a: (typeof agenda)[number]) => isMissionDone(a.habit, dayLogOf(a));
  let nextMission: { habit: Habit; timeLabel: string } | null = null;
  for (const g of groupLabels) {
    const candidate = (grouped[g.key] ?? []).find((a) => !isNextMissionDone(a));
    if (candidate) {
      nextMission = { habit: candidate.habit, timeLabel: g.label };
      break;
    }
  }

  // ===== Fitur: Bagikan Rekap Pekan =====
  // Web Share API (mobile) dengan fallback salin ke clipboard — teks ringkas
  // berisi capaian pekan ini vs pekan lalu, tanpa data sensitif penuh.
  // Rentang pekan nyata untuk stempel tanggal editorial (Rekap Pekan):
  // dihitung dari d.today (WIB) via weekStart — bukan tanggal karangan.
  const weekRecapStart = weekStart(d.today);
  const weekRecapEnd = addDays(weekRecapStart, 6);
  const weekRecapText = [
    "Rekap pekan Rutina:",
    `- Misi selesai ${d.weekRecap.missionsDone}/${d.weekRecap.missionsTotal} (pekan lalu ${d.weekRecap.prevDone}/${d.weekRecap.prevTotal})`,
    `- Latihan ${d.weekRecap.workouts} sesi`,
    `- Streak ${d.streak.current} hari · Level ${d.level}`,
    `- Masuk ${formatRupiah(d.weekRecap.income, { compact: true })} · Keluar ${formatRupiah(d.weekRecap.spent, { compact: true })}`,
  ].join("\n");
  const shareRecap = async () => {
    // audit 3-b#6: kegagalan share/clipboard TIDAK BOLEH bisu — di iframe
    // sandboxed (Preview Panel) navigator.share tak tersedia dan clipboard
    // ditolak; dulu tombol ini no-op senyap. AbortError = pengguna batal, bukan
    // error. Selain itu: coba clipboard, bila gagal toast penjelas.
    try {
      if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
        await navigator.share({ title: "Rekap Rutina", text: weekRecapText });
        return;
      }
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return;
      // jatuh ke clipboard di bawah
    }
    try {
      await navigator.clipboard.writeText(weekRecapText);
      celebrate({ kind: "copy", title: "Rekap pekan disalin", tone: "garden" });
    } catch {
      toast.error("Tidak bisa membagikan di lingkungan ini. Salin manual bila perlu.");
    }
  };

  return (
    <div className="flex flex-col">
      {/* audit E-F5: refetch latar yang gagal saat cache masih ada tidak boleh
          bisu — beranda bisa menampilkan angka basi tanpa jalan pemulihan. */}
      {isError && data && (
        <div
          className="mx-4 mt-3 flex items-center gap-3 rounded-xl border border-clay/40 bg-clay-soft p-3"
          role="status"
        >
          <AlertTriangle className="h-4 w-4 shrink-0 text-clay" aria-hidden="true" />
          <p className="min-w-0 flex-1 text-xs font-semibold leading-snug text-clay-deep">
            Beranda mungkin tidak mutakhir — gagal memuat ulang data.
          </p>
          <button
            onClick={() => refetch()}
            className="press min-h-[44px] shrink-0 rounded-lg bg-clay px-3 text-xs font-bold text-white"
          >
            Coba Lagi
          </button>
        </div>
      )}
      {/* ===== Header ===== */}
      {/* Band header memakai tint teal (garden-soft) — disiplin tone:
          gold HANYA untuk streak/XP/piala (docs/DESIGN.md §1a). overflow-hidden:
          ranting aksen menetes keluar tepi kanan TANPA memperlebar scroll
          (temuan test text-clipping: -right-2 menambah scrollWidth 8px). */}
      {/* pt safe-area: konten tidak tertutup notch/status bar di PWA standalone */}
      <div className="bg-garden-soft/30 px-4 pt-[max(1.5rem,env(safe-area-inset-top))] pb-4 relative overflow-hidden">
        {/* Aksen botanical band sapaan: ranting + daun samar meniti sisi kanan
            (di belakang tombol). Dekoratif aria-hidden, pointer-events-none,
            kontras teks tidak terganggu (garis tipis opasitas rendah). */}
        <svg
          viewBox="0 0 200 140"
          fill="none"
          aria-hidden="true"
          className="pointer-events-none absolute -right-2 -top-3 h-[128px] w-[180px] opacity-60"
        >
          <path d="M10 128 C60 100, 120 70, 190 18" stroke="var(--garden)" strokeWidth="2" strokeLinecap="round" opacity="0.35" />
          <path
            d="M96 84 C88 70, 88 56, 96 44 C110 52, 112 70, 102 84 Z"
            fill="var(--garden-soft)"
            stroke="var(--garden)"
            strokeWidth="1.8"
            strokeLinejoin="round"
            opacity="0.9"
          />
          <path
            d="M136 62 C130 50, 132 38, 140 30 C152 38, 152 54, 144 64 Z"
            fill="var(--garden-soft)"
            stroke="var(--garden)"
            strokeWidth="1.7"
            strokeLinejoin="round"
            opacity="0.75"
          />
          <path
            d="M60 108 C52 98, 52 86, 60 78 C70 86, 70 100, 62 108 Z"
            fill="var(--garden-soft)"
            stroke="var(--garden)"
            strokeWidth="1.7"
            strokeLinejoin="round"
            opacity="0.6"
          />
          <circle cx="190" cy="18" r="3" fill="var(--gold)" opacity="0.55" />
        </svg>
        <div className="relative flex items-start justify-between">
          <div className="min-w-0">
            {/* Lockup tanggal editorial: nama hari (display, tracking) +
                tanggal pendek — hierarki tanggal lebih kuat, seperti kop
                jurnal. Tanggal panjang tetap tersedia di stempel hero-date. */}
            <p className="flex flex-wrap items-baseline gap-x-1.5">
              <span className="font-display text-sm font-extrabold uppercase tracking-wide text-garden-deep">
                {dayName(d.today)}
              </span>
              <span className="text-xs font-semibold text-muted-foreground tabular">{formatDateID(d.today)}</span>
            </p>
            {/* #2 tipografi fluid clamp(): sapaan tumbuh mulus 22→26px
                mengikuti lebar viewport, min/rem menjaga aksesibilitas. */}
            <h1 className="text-fluid-display font-bold mt-0.5 line-clamp-2 break-words">
              {greeting()}, {profile?.name ?? "Sahabat"}
            </h1>
            {profile?.identityVoice && (
              <p className="font-script text-lg text-garden-deep leading-snug mt-1 line-clamp-2 text-balance">
                “{profile.identityVoice}”
              </p>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => setPage("journal")}
              aria-label="Buka Jurnal"
              className="press h-11 w-11 rounded-full bg-card border border-border shadow-soft flex items-center justify-center text-writer-deep"
            >
              <NotebookText className="h-5 w-5" />
            </button>
            <button
              onClick={() => setPage("profile")}
              aria-label="Buka Profil"
              className="press h-11 w-11 rounded-full bg-garden text-white shadow-soft flex items-center justify-center font-bold"
            >
              {(profile?.name ?? "S").slice(0, 1).toUpperCase()}
            </button>
          </div>
        </div>

        {/* Progress: papan BENTO GRID (ui-ux-pro-max skill #39 "Bento Box Grid",
            status active) — komposisi baru: Daily Focus Hero full-width
            (col-span-2) di puncak papan, lalu streak & level 1×1, saldo
            full-span. Gap 10px, radius rounded-xl (18px), shadow halus,
            hover scale 1.02. Rincian komposisi: docs/DESIGN.md §4b. */}
        <div className="mt-4 grid grid-cols-2 gap-2.5">
          {/* Daily Focus Hero — full-width (2 kolom): progres hari ini,
              pesan kontekstual dari data aktual, misi berikutnya, dan CTA
              yang berfungsi (satu tujuan yang jelas). */}
          <DailyFocusHero
            today={d.today}
            done={doneForSelected}
            total={agenda.length}
            nextMission={nextMission}
            dayCloseAvailable={!!d.dayClose}
            dayCloseClosed={!!d.dayClose?.closed}
            onAddHabit={() => setQuickAction("habit")}
            onGoAgenda={() => {
              // Temuan PR#4-C: chip menuju baris misi (ekspansi + scroll + fokus),
              // bukan sekadar ke puncak daftar yang bisa menyembunyikan misi.
              if (nextMission) goToMission(nextMission.habit.id);
            }}
            onGoDayClose={() => scrollToSection("ritual-tutup-hari")}
            onGoJournal={() => setPage("journal")}
          />
          {/* Streak — tile 1×1 */}
          <div className="bento-tile bg-card rounded-xl border border-border/70 shadow-soft p-3.5 flex flex-col justify-between gap-2 min-w-0">
            {/* Audit teks 2026-12: kata "Streak" wajib utuh di SEMUA viewport.
                Dulu label di-truncate + badge rekor max-w-[104px] dalam satu
                baris → "Stre…" di 320px. Sekarang: badge rekor turun ke baris
                kedua (flex-wrap) saat tak muat; label tetap natural width. */}
            <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 min-w-0">
              <div className="h-8 w-8 rounded-full bg-gold-soft flex items-center justify-center shrink-0">
                <Flame className="h-4 w-4 text-gold" />
              </div>
              <p
                data-audit-full-label="streak-label"
                className="shrink-0 text-[11px] font-bold uppercase tracking-wide text-muted-foreground"
              >
                Streak
              </p>
              {/* Rekor historis tetap terlihat saat streak berjalan sedang 0 — motivasi
                  tanpa menggurui. Badge turun baris di viewport sempit alih-alih
                  memaksa label terpotong; angka rekor tetap terbaca penuh. */}
              {d.streak.best > 0 && (
                <span className="ml-auto inline-flex max-w-full items-center gap-1 rounded-full bg-gold-soft px-2 py-0.5 text-[11px] font-bold text-gold-deep tabular">
                  <span className="truncate" title={`rekor ${d.streak.best} hari`}>
                    rekor {d.streak.best} hari
                  </span>
                </span>
              )}
            </div>
            <div className="min-w-0">
              <p className="text-fluid-stat font-extrabold tabular">
                <CountUp value={d.streak.current} /> <span className="text-xs font-bold text-muted-foreground">hari</span>
              </p>
              {/* Stempel milestone streak (data nyata d.streak.current — 3/7/14/30
                  hari): mark editorial ala koleksi piala; tercapai = gold + centang,
                  menunggu = netral dashed. Ringkasan untuk SR di baris teks. */}
              <div className="mt-1.5 flex items-center gap-1.5" aria-hidden="true">
                {STREAK_STAMPS.map((m) => (
                  <span
                    key={m}
                    title={d.streak.current >= m ? `stempel ${m} hari tercapai` : `stempel ${m} hari`}
                    className={cn(
                      "grid h-[18px] w-[18px] place-items-center rounded-full border",
                      d.streak.current >= m
                        ? "border-gold/70 bg-gold-soft text-gold-deep"
                        : "border-dashed border-border/90"
                    )}
                  >
                    {d.streak.current >= m ? (
                      <Check className="h-2.5 w-2.5" strokeWidth={3.5} />
                    ) : (
                      <span className="h-1 w-1 rounded-full bg-border" />
                    )}
                  </span>
                ))}
              </div>
              <p className="sr-only">
                Stempel streak: {STREAK_STAMPS.filter((m) => d.streak.current >= m).length} dari {STREAK_STAMPS.length} tercapai.
              </p>
              {/* Kelompok kata nowrap: pemenggalan di tile sempit jatuh di
                  pemisah "·", bukan menyisakan kata yatim (pola §4d). */}
              <p className="text-[11px] text-muted-foreground mt-0.5 leading-snug tabular">
                {(() => {
                  const next = STREAK_STAMPS.find((m) => d.streak.current < m);
                  return next ? (
                    <>
                      {/* Dua kelompok nowrap pendek — satu nowrap panjang
                          (\"menuju stempel N hari\" ±121px) luber keluar tile
                          tersempit di 320px (audit visual 3.0 P2). */}
                      <span className="whitespace-nowrap">menuju</span>{" "}
                      <span className="whitespace-nowrap">stempel {next} hari</span>
                      {" · "}
                      <span className="whitespace-nowrap">{next - d.streak.current} lagi</span>
                    </>
                  ) : (
                    "semua stempel streak tercapai"
                  );
                })()}
              </p>
              {statsQuery.data && (
                <div className="mt-1.5">
                  <Sparkline data={streakSpark} height={22} strokeWidth={2} />
                  <p className="text-[11px] text-muted-foreground mt-0.5 leading-snug">
                    <span className="whitespace-nowrap">misi per hari</span>
                    {" · "}
                    <span className="whitespace-nowrap">7 hari</span>
                  </p>
                </div>
              )}
              {statsQuery.isError && (
                <button
                  onClick={() => statsQuery.refetch()}
                  className="press mt-1 inline-flex min-h-[44px] items-center text-left text-xs font-semibold text-muted-foreground underline underline-offset-2"
                >
                  Grafik streak gagal dimuat — ketuk untuk coba lagi
                </button>
              )}
            </div>
          </div>
          {/* Level — tile 1×1 interaktif */}
          <button
            onClick={() => setPage("stats")}
            aria-label={`Level ${d.level} · ${d.xp.toLocaleString("id-ID")} XP — buka Statistik`}
            className="press bento-tile bg-card rounded-xl border border-border/70 shadow-soft p-3.5 text-left flex flex-col justify-between gap-2"
          >
            <p className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
              Level <span className="font-extrabold text-foreground">{d.level}</span>
            </p>
            <div className="min-w-0">
              <p className="text-fluid-stat font-extrabold tabular">
                <CountUp value={d.xp} /> <span className="text-xs font-bold text-muted-foreground">XP</span>
              </p>
              <MetricBar value={d.levelProgress * 100} max={100} height={7} className="mt-2" label="Progres Level" />
              <p className="text-[11px] text-muted-foreground mt-1 tabular">
                <span className="font-bold text-primary">{xpToNextLevel.toLocaleString("id-ID")} XP</span> ke Level{" "}
                {d.level + 1}
              </p>
            </div>
          </button>
          {/* Saldo — full-span interaktif (intipan lintas modul ke The Vault).
              Layout horizontal full-span: angka di kiri (figur hero tabular),
              sparkline pengeluaran di kanan — dua figur uang + grafik muat
              berdampingan tanpa membuat tile tinggi; flex-wrap menjaga
              viewport sempit (sparkline turun baris alih-alih terdorong).
              Sentuhan ledger: kuitansi kecil di pojok + garis total putus-putus
              di bawah saldo (aksen satu, ReceiptDoodle aria-hidden). */}
          <button
            onClick={() => setPage("finance")}
            aria-label={`Saldo ${statsQuery.data ? formatRupiah(statsQuery.data.finance.netBalance, { compact: true }) : "—"} — buka Keuangan`}
            className="press bento-tile col-span-2 bg-card rounded-xl border border-border/70 shadow-soft p-3.5 text-left relative overflow-hidden"
          >
            <ReceiptDoodle className="pointer-events-none absolute right-3 top-2 h-12 w-auto opacity-70" />
            <div className="flex flex-wrap items-end justify-between gap-x-5 gap-y-2">
              <div className="min-w-0 flex-1 basis-44">
                <div className="flex items-center gap-1.5 min-w-0">
                  <div className="h-8 w-8 rounded-full bg-vault-soft flex items-center justify-center shrink-0">
                    <Wallet className="h-4 w-4 text-vault-deep" />
                  </div>
                  <p className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">Saldo</p>
                </div>
                <div className="min-w-0 mt-1.5">
                  {/* Nilai uang selalu utuh (break-words) — ellipsis pada saldo = data hilang.
                      text-fluid-stat: satu skala dengan figur hero Streak/Level (DESIGN.md
                      "hero numbers in Nunito, tabular"). */}
                  <p className="text-fluid-stat font-extrabold tabular leading-none break-words">
                    {statsQuery.data ? formatRupiah(statsQuery.data.finance.netBalance, { compact: true }) : "—"}
                  </p>
                  {/* Baris kuitansi: garis total putus-putus (ledger) lalu rincian. */}
                  <p className="text-[11px] text-muted-foreground mt-1.5 pt-1.5 border-t border-dashed border-border/90 break-words leading-snug tabular">
                    keluar{" "}
                    <span className="font-bold text-clay-deep">
                      {statsQuery.data ? formatRupiah(statsQuery.data.finance.expense30d, { compact: true }) : "—"}
                    </span>{" "}
                    · 30 hari
                  </p>
                </div>
              </div>
              {statsQuery.data && saldoSpark.length >= 2 && (
                <div className="min-w-[120px] max-w-[230px] flex-1 basis-32">
                  <Sparkline data={saldoSpark} height={26} strokeWidth={2} color={CLAY} showDot={false} />
                  <p className="text-[11px] text-muted-foreground mt-0.5 leading-snug">
                    <span className="whitespace-nowrap">pengeluaran harian</span>
                    {" · "}
                    <span className="whitespace-nowrap">14 hari</span>
                  </p>
                </div>
              )}
            </div>
          </button>
        </div>
      </div>

      {/* ===== Agenda ===== */}
      {/* Momen dekoratif halaman (satu per halaman, taste-skill): selotip washi
          di puncak kartu — identitas "jurnal fisik" Field Notes. aria-hidden,
          tak mengganggu hierarki & tab order. */}
      <div className="px-4 mt-4 relative">
        <div
          aria-hidden="true"
          className="absolute -top-2.5 left-1/2 -translate-x-1/2 -rotate-2 h-5 w-24 rounded-sm bg-gold-soft/80 border border-border/60 shadow-soft pointer-events-none"
        />
        <SectionCard
          title="Agenda Hari Ini"
          tone="garden"
          icon={<Target className="h-4 w-4 text-garden-deep" />}
          /* Temuan audit PR#4-A: saat agenda kosong CTA tambah kebiasaan
             HIDUP di Daily Focus Hero (satu CTA utama per keadaan). Tombol
             header dan tombol EmptyState dulunya menggandakan aksi yang sama
             sehingga area kosong justru ramai 3 tombol. Saat ada misi, tombol
             header kembali (konteks menambah di tengah daftar). */
          action={
            agenda.length > 0 ? (
              <button
                onClick={() => setQuickAction("habit")}
                className="press inline-flex min-h-[44px] items-center gap-1 text-xs font-bold text-garden-deep bg-garden-soft rounded-full px-3 py-1.5"
              >
                <Plus className="h-3.5 w-3.5" /> Tambah
              </button>
            ) : undefined
          }
        >
          {agenda.length === 0 ? (
            <EmptyState
              icon={<Target className="h-6 w-6" />}
              illustration={<IlloSproutMission className="mx-auto" />}
              /* Temuan audit PR#4-B: agenda kosong TIDAK berarti pengguna
                 belum punya kebiasaan — payload home menyaring agenda
                 berdasarkan jadwal hari ini. Copy tidak boleh mengklaim
                 "kebiasaan pertama" tanpa data yang membuktikannya. */
              title="Belum ada misi terjadwal hari ini"
              description="Misi mengikuti jadwal kebiasaan. Tambah kebiasaan baru, atau atur jadwal di Taman."
            />
          ) : (
            <div id="agenda-hari-ini-list" className="space-y-4">
              {agendaPreviewGroups.map((g) => {
                const items = g.items;
                if (!items?.length) return null;
                const GroupIcon = GROUP_ICON[g.key] ?? Clock;
                return (
                  <div key={g.key}>
                    {/* Kepala kelompok ala planner: ikon waktu dalam medali +
                        label + garis putus-putus ke kanan (timeline editorial). */}
                    <div className="mb-2 flex items-center gap-2">
                      <span
                        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-garden-soft text-garden-deep"
                        aria-hidden="true"
                      >
                        <GroupIcon className="h-3.5 w-3.5" />
                      </span>
                      <p className="shrink-0 text-xs font-bold uppercase tracking-wide text-muted-foreground">{g.label}</p>
                      <span className="h-px min-w-4 flex-1 border-t border-dashed border-border/80" aria-hidden="true" />
                    </div>
                    {/* Rel timeline: garis putus-putus menghubungkan baris misi
                        ke ikon kelompok — seperti halaman agenda planner.
                        ml-[11px] menyelaraskan rel ke pusat medali ikon (12px).
                        stagger-rows (ux #7) pindah ke rel — baris tetap anak
                        langsung container animasi (cap 8 anak tetap berlaku). */}
                    <div className="ml-[11px] border-l border-dashed border-border/80 pl-3 space-y-2 stagger-rows">
                      {items.map((a) => {
                        const dayLog = dayLogOf(a);
                        return (
                          <AgendaRow
                            key={a.habit.id}
                            habit={a.habit}
                            log={dayLog}
                            checking={checkMutation.isPending && checkMutation.variables?.id === a.habit.id}
                            onCheck={(value) => checkMutation.mutate({ id: a.habit.id, value })}
                          />
                        );
                      })}
                    </div>
                  </div>
                );
              })}
              {/* ux-guidelines #84 & #115: disclosure "+n" — buka sisa agenda / lipat kembali */}
              <ShowAllToggle
                total={agenda.length}
                visibleCount={showAllAgenda ? agenda.length : Math.min(agenda.length, AGENDA_PREVIEW_TOTAL)}
                expanded={showAllAgenda}
                onToggle={() => setShowAllAgenda((v) => !v)}
                controlsId="agenda-hari-ini-list"
              />
              <button
                onClick={() => setPage("habits")}
                className="press w-full min-h-[44px] text-xs font-semibold text-muted-foreground hover:text-foreground flex items-center justify-center gap-1 py-1"
              >
                <ArchiveRestore className="h-3.5 w-3.5" />
                Kelola & pulihkan kebiasaan di Taman
              </button>
            </div>
          )}
        </SectionCard>
      </div>

      {/* ===== Intensitas misi (rolling 7 hari) ===== */}
      {/* Pemilih tanggal (strip kalender) dihapus — permintaan produk: Beranda
          fokus "hari ini"; riwayat per kebiasaan tetap ada di tab Kebiasaan.
          Presentasi baru: kartu section penuh + legenda skala (makna warna
          sel tetap sama — kosong = secondary, terisi = garden makin pekat). */}
      <div className="px-4 mt-4">
        {statsQuery.data && (
          <SectionCard
            title="Intensitas Misi"
            tone="garden"
            icon={<Activity className="h-4 w-4 text-garden-deep" />}
            /* Sublabel jendela data (bukan DateStamp — disiplin "satu stempel
               tanggal per layar" dijaga tes visual-system untuk Rekap Pekan). */
            action={
              <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground tabular">
                7 hari terakhir
              </span>
            }
          >
            <HeatGrid
              columns={7}
              className="gap-1"
              max={Math.max(1, d.profile?.dailyMissionTarget ?? 4, ...stripDays.map((ds) => activityByDate.get(ds) ?? 0))}
              cells={stripDays.map((ds) => ({
                value: activityByDate.get(ds) ?? 0,
                label: `${formatDateID(ds, true)}: ${activityByDate.get(ds) ?? 0} misi`,
              }))}
            />
            {/* Legenda skala — selaras HeatGrid (kosong = secondary penuh,
                terisi = garden opasitas 0.25→1.0 mengikuti intensitas). */}
            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1" aria-hidden="true">
                <span className="h-2.5 w-2.5 rounded-[4px] bg-secondary" />
                <span className="h-2.5 w-2.5 rounded-[4px] bg-primary opacity-25" />
                <span className="h-2.5 w-2.5 rounded-[4px] bg-primary opacity-60" />
                <span className="h-2.5 w-2.5 rounded-[4px] bg-primary" />
              </div>
              <p className="text-[11px] text-muted-foreground leading-snug">kosong → penuh · misi per hari</p>
            </div>
          </SectionCard>
        )}
      </div>

      {/* ===== Sorotan Hari Ini ===== */}
      {/* motion.csv #4: reveal halus kartu (fade + y 8px — terbaca fade, bukan
          slide); aksen tunggal kartu, durasi 0.3s ease keluar-lembut. */}
      {d.highlight && (
        <motion.div
          className="px-4 mt-4"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
        >
          <div
            className={cn(
              "relative overflow-hidden rounded-xl p-4",
              highlightCelebrate
                ? "bg-gold text-white shadow-lift"
                : "bg-card border border-border/70 shadow-soft"
            )}
          >
            <div className="flex items-start gap-3 relative">
              <span className={cn("h-10 w-10 rounded-xl flex items-center justify-center shrink-0", highlightChip)}>
                <HighlightIcon className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                {/* h2 — navigasi per-heading harus menemukan bagian ini juga
                    (audit visual 3.0 P2: label jangan <p>). */}
                <h2 className={cn("text-xs font-bold uppercase tracking-widest", highlightCelebrate ? "text-white/95" : "text-muted-foreground")}>
                  Sorotan Hari Ini
                </h2>
                <p className={cn("font-bold leading-snug mt-0.5 line-clamp-2 break-words", !highlightCelebrate && "text-foreground")}>
                  {d.highlight.title}
                </p>
                <p className={cn("text-xs mt-1 leading-relaxed line-clamp-3", highlightCelebrate ? "text-white/95" : "text-muted-foreground")}>
                  {d.highlight.description}
                </p>
              </div>
            </div>
            {d.highlight.kind === "budget" && topBudget && (
              // Radius konsentris: sudut bawah tile flush di dasar hero
              // (rounded-xl 18px, gap p-4 16px, tanpa border) → 18−16 = 2px;
              // sudut atas bebas (di tengah kartu, bukan di bawah arc host).
              // bg-secondary/60 (bukan bg-card): kartu induk sudah netral —
              // panel dalam flat tanpa bayangan ganda.
              <div className="relative mt-3 rounded-xl r-inner-b [--r-outer:var(--radius-xl)] [--r-gap:calc(var(--spacing)*4)] bg-secondary/60 p-3">
                <div className="flex items-center justify-between gap-2">
                  {/* Nama kategori anggaran dinamis — membungkus alih-alih ellipsis;
                      persentase tetap kanan dan selalu terlihat. */}
                  <span data-audit-full-label="budget-name" className="min-w-0 break-words leading-snug text-xs font-bold text-muted-foreground uppercase tracking-wide">
                    Anggaran {topBudget.category}
                  </span>
                  <span className="shrink-0 text-xs font-bold tabular">
                    {Math.round(((topBudget.spent ?? 0) / topBudget.monthlyLimit) * 100)}%
                  </span>
                </div>
                <MetricBar
                  value={topBudget.spent ?? 0}
                  max={topBudget.monthlyLimit}
                  height={8}
                  className="mt-2"
                  label={`Anggaran ${topBudget.category}`}
                />
                <p className="text-xs text-muted-foreground mt-1.5 tabular">
                  {formatRupiah(topBudget.spent ?? 0)} dari {formatRupiah(topBudget.monthlyLimit)} limit bulanan
                </p>
              </div>
            )}
          </div>
        </motion.div>
      )}

      {/* ===== Ritual Tutup Hari (Jaga Catatan) ===== */}
      {/* Tiga ketukan sebelum tidur: misi, kas, satu kalimat refleksi. Muncul
          hanya untuk hari ini WIB — ritual hari ini, bukan tanggal lampau.
          id="ritual-tutup-hari": target CTA "Tutup Hari" pada hero. */}
      {d.dayClose && (
        <div id="ritual-tutup-hari" tabIndex={-1} className="px-4 mt-4">
          <SectionCard
            title="Tutup Hari"
            tone={d.dayClose.closed ? "gold" : "stone"}
            icon={
              d.dayClose.closed ? (
                <BadgeCheck className="h-4 w-4 text-gold-deep" />
              ) : (
                <MoonStar className="h-4 w-4 text-foreground" />
              )
            }
          >
            <div className="space-y-2">
              <DayCloseRow
                done={d.dayClose.habitsRemaining === 0}
                disabled={d.dayClose.habitsTotal === 0}
                label="Misi harian"
                detail={
                  d.dayClose.habitsTotal === 0
                    ? "Belum ada misi terjadwal"
                    : `${d.dayClose.habitsTotal - d.dayClose.habitsRemaining}/${d.dayClose.habitsTotal} selesai`
                }
                actionLabel="Lanjut"
                onClick={() => setPage("habits")}
              />
              <DayCloseRow
                done={d.dayClose.financeLogged}
                label="Catatan keuangan"
                detail={d.dayClose.financeLogged ? "Kas hari ini tercatat" : "Belum ada satu pun catatan"}
                actionLabel="Catat"
                onClick={() => openTransactionSheet()}
              />
              <DayCloseRow
                done={d.dayClose.journalLogged}
                label="Refleksi jurnal"
                detail={d.dayClose.journalLogged ? "Satu catatan sudah ditulis" : "Satu kalimat pun cukup"}
                actionLabel="Tulis"
                onClick={() =>
                  openJournalSheet({
                    title: `Tutup Hari — ${formatDateID(d.today)}`,
                    folder: "Refleksi",
                  })
                }
              />
            </div>
            {d.dayClose.closed ? (
              <div className="mt-3 flex items-center gap-2.5 rounded-xl bg-gold-soft p-3">
                <BadgeCheck className="h-5 w-5 shrink-0 text-gold-deep" />
                <p className="min-w-0 text-xs font-semibold leading-relaxed text-gold-deep">
                  Hari ditutup rapi — misi, kas, dan refleksi semua tercatat.
                  Selamat beristirahat.
                </p>
                {/* Expressive Field Notes: segel "hari ditutup" — milestone
                    nyata dari dayClose.closed (bukan ornamen tanpa kondisi).
                    Dekoratif: makna dibawa teks di sebelahnya; stamp-in =
                    animasi stempel sekali saat muncul (guard reduced-motion). */}
                <span className="stamp-in ml-auto inline-flex shrink-0">
                  <SealCheck />
                </span>
              </div>
            ) : (
              <p className="mt-3 px-1 text-xs text-muted-foreground">
                Tiga ketukan kecil sebelum tidur: misi, kas, dan satu kalimat
                refleksi — hari besok lebih ringan kalau hari ini ditutup rapi.
              </p>
            )}
          </SectionCard>
        </div>
      )}

      {/* ===== Rekap Pekan ===== */}
      <div className="px-4 mt-4">
        <SectionCard
          title="Rekap Pekan"
          tone="studio"
          icon={<BarChart3 className="h-4 w-4 text-studio-deep" />}
          action={
            <div className="flex items-center gap-2">
              {/* Expressive Field Notes: stempel tanggal pekan aktual
                  (Sen–Min dihitung dari d.today) menggantikan label statis.
                  Data nyata: rentang pekan berjalan. */}
              <DateStamp>
                {formatDayMonth(weekRecapStart)}–{formatDayMonth(weekRecapEnd)}
              </DateStamp>
              <button
                onClick={shareRecap}
                aria-label="Bagikan rekap pekan"
                className="press inline-flex min-h-[44px] items-center gap-1 text-xs font-bold text-studio-deep bg-studio-soft rounded-full px-3 py-1.5"
              >
                <Share2 className="h-3.5 w-3.5" />
                Bagikan
              </button>
            </div>
          }
        >
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-studio-soft p-3">
              <div className="flex items-center justify-between gap-1">
                <span className="text-xs font-bold text-studio-deep uppercase">Misi selesai</span>
                <DeltaBadge delta={d.weekRecap.missionsDone - d.weekRecap.prevDone} />
              </div>
              <MetricBar
                value={d.weekRecap.missionsDone}
                max={Math.max(1, d.weekRecap.missionsTotal)}
                height={8}
                className="mt-2.5"
              />
              <p className="mt-2 text-xs text-muted-foreground tabular">
                {d.weekRecap.missionsDone}/{d.weekRecap.missionsTotal} misi · pekan lalu {d.weekRecap.prevDone}/
                {d.weekRecap.prevTotal}
              </p>
            </div>
            <div className="rounded-xl bg-studio-soft p-3">
              <div className="flex items-center justify-between gap-1">
                <span className="text-xs font-bold text-studio-deep uppercase">Latihan</span>
                {workoutDelta !== null && <DeltaBadge delta={workoutDelta} />}
              </div>
              <p className="text-fluid-stat font-extrabold tabular text-studio-deep mt-1">{d.weekRecap.workouts} <span className="text-sm">sesi</span></p>
              <p className="text-xs text-muted-foreground mt-0.5">minggu berjalan</p>
              {statsQuery.data && statsQuery.data.fitness.weeklyWorkouts.some((w) => w.sessions > 0) && (
                <div className="mt-1.5">
                  <MiniBars
                    data={statsQuery.data.fitness.weeklyWorkouts.map((w) => ({ label: w.label, value: w.sessions }))}
                    height={24}
                    showLabels={false}
                    color="var(--chart-2)"
                    highlightIndex={statsQuery.data.fitness.weeklyWorkouts.length - 1}
                  />
                </div>
              )}
            </div>
          </div>
          {statsQuery.data && (
            <div className="mt-3">
              <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground mb-1.5">
                Misi per hari · pekan ini vs pekan lalu
              </p>
              <MiniBars
                data={weekBars}
                showAlt
                height={72}
                highlightIndex={todayBarIdx >= 0 ? todayBarIdx : undefined}
              />
              <div className="flex gap-3 mt-1">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                  <span className="h-2 w-2 rounded-[3px]" style={{ background: SAGE }} /> Pekan ini
                </span>
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                  <span className="h-2 w-2 rounded-[3px]" style={{ background: NEUTRAL }} /> Pekan lalu
                </span>
              </div>
            </div>
          )}
        </SectionCard>
      </div>

      {/* ===== Kutipan refleksi ===== */}
      {d.quote && (
        <div className="px-4 mt-4">
          <div className="relative rounded-xl bg-writer-soft border border-writer/15 p-4 overflow-hidden">
            <QuoteIcon className="absolute -top-2 -right-2 h-16 w-16 text-writer/10" />
            {/* Bookmark daun menandai halaman refleksi (keluarga visual Jurnal,
                aksen kecil aria-hidden — tidak bersaing dengan teks kutipan). */}
            <LeafBookmark className="absolute left-3 top-1.5 h-8 w-auto -rotate-2" />
            <h2 className="text-xs font-bold uppercase tracking-widest text-writer-deep/85 mb-1 pl-5">
              Refleksi hari ini
            </h2>
            <p className="break-words font-script text-xl leading-snug text-writer-deep">
              “{d.quote.text}”
            </p>
            <div className="flex items-center justify-between gap-2 mt-2">
              <span className="min-w-0 break-words leading-snug text-xs font-semibold text-writer-deep/85">— {d.quote.author}</span>
              <button
                onClick={() => saveQuoteMutation.mutate({ text: d.quote!.text, author: d.quote!.author })}
                disabled={saveQuoteMutation.isPending}
                className="press inline-flex min-h-[44px] shrink-0 items-center gap-1 text-xs font-bold bg-writer-deep text-white rounded-full px-3 py-1.5 disabled:opacity-60"
              >
                <BookmarkPlus className="h-3.5 w-3.5" />
                Simpan ke Jurnal
              </button>
            </div>
            <FieldError message={quoteError} />
          </div>
        </div>
      )}

      {/* ===== Aktivitas lintas modul ===== */}
      <div className="px-4 mt-4 mb-2">
        <SectionCard title="Lintas Modul" icon={<CircleCheck className="h-4 w-4 text-foreground" />}>
          <div className="rounded-xl bg-vault-soft p-3">
            <div className="flex items-center gap-3">
              <span className="h-9 w-9 rounded-lg bg-card flex items-center justify-center shrink-0">
                <Wallet className="h-5 w-5 text-vault-deep" />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-bold text-vault-deep uppercase">Arus kas hari ini</p>
                <p className="text-sm font-bold text-foreground break-words tabular leading-snug">
                  <span className="text-garden-deep">+{formatRupiah(d.cashflowToday.income, { compact: true })}</span>
                  {" · "}
                  <span className="text-clay-deep">−{formatRupiah(d.cashflowToday.expense, { compact: true })}</span>
                </p>
              </div>
            </div>
            {cashflowBars.length > 0 && (
              <div className="mt-2.5 border-t border-border/50 pt-2.5">
                <MiniBars
                  data={cashflowBars}
                  showAlt
                  label="Keluar"
                  altLabel="Masuk"
                  color={CLAY}
                  altColor={SAGE}
                  height={56}
                  showLabels={false}
                  highlightIndex={cashflowTodayIdx >= 0 ? cashflowTodayIdx : undefined}
                />
              </div>
            )}
          </div>
          <button
            onClick={() => setPage("stats")}
            className="press mt-3 w-full rounded-xl bg-secondary py-2.5 text-sm font-bold flex items-center justify-center gap-1.5 min-h-[44px]"
          >
            <BarChart3 className="h-4 w-4" />
            Buka Statistik
          </button>
        </SectionCard>
      </div>
    </div>
  );
}

// ============ Ritual Tutup Hari — baris checklist ============

// React.memo: baris re-render hanya saat statusnya berubah, bukan saat
// state lain Beranda berubah (pola sama dengan AgendaRow).
const DayCloseRow = React.memo(function DayCloseRow({
  done,
  label,
  detail,
  actionLabel,
  onClick,
  disabled,
}: {
  done: boolean;
  label: string;
  detail: string;
  actionLabel: string;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      aria-label={`${label}: ${detail}`}
      className={cn(
        "press flex min-h-[44px] w-full items-center gap-3 rounded-xl border p-2.5 text-left transition-colors",
        done ? "border-garden/20 bg-garden-soft" : "border-border/70 bg-card",
        disabled && "opacity-60"
      )}
    >
      <span
        className={cn(
          "flex h-8 w-8 shrink-0 items-center justify-center rounded-full",
          done ? "bg-garden text-white" : "bg-secondary text-muted-foreground"
        )}
        aria-hidden="true"
      >
        <CircleCheck className="h-4 w-4" strokeWidth={done ? 2.4 : 1.8} />
      </span>
      <span className="min-w-0 flex-1">
        <span className={cn("block text-sm font-bold leading-tight", done && "text-garden-deep")}>
          {label}
        </span>
        <span className="block text-xs text-muted-foreground break-words leading-snug">{detail}</span>
      </span>
      <span
        className={cn(
          "shrink-0 inline-flex items-center gap-0.5 text-xs font-bold",
          done ? "text-garden-deep" : "text-primary"
        )}
      >
        {done ? "Beres" : actionLabel}
        <ChevronRight className="h-3.5 w-3.5 opacity-60" aria-hidden="true" />
      </span>
    </button>
  );
});

// ============ Agenda row ============

// React.memo: baris agenda cukup re-render saat props-nya berubah,
// bukan saat state lain di HomeScreen berubah.
const AgendaRow = React.memo(function AgendaRow({
  habit,
  log,
  checking,
  onCheck,
}: {
  habit: Habit;
  log: import("@/types/rutina").HabitLog | null;
  /** Guard dobel-ketuk: true saat mutasi check baris ini sedang berjalan
      (pola sama dengan habits-screen) agar tap cepat 2× tidak toggle maju-mundur. */
  checking: boolean;
  onCheck: (value?: number) => void;
}) {
  const IconEl = React.createElement(habitIcon(habit.icon), {
    className: cn("h-5 w-5", habitColor(habit.color).deep),
  });
  const color = habitColor(habit.color);
  const done = isMissionDone(habit, log);
  const isMeasured = habit.unitTarget !== null;

  // motion rule check-pop (ux #119): aksen pop sekali per aksi sukses — check
  // jadi done atau +step menaikkan nilai. Counter lokal pendek-umur di-increment
  // di handler yang sama dengan mutasi; key pada span ikon ikut berubah →
  // animasi CSS replay tanpa animationend. State internal baris → memo
  // AgendaRow tetap aman; saat `checking` tombol disabled → guard dobel-ketuk
  // mencegah pop terpicu lagi.
  const [pop, setPop] = React.useState(0);

  const incr = () => {
    setPop((p) => p + 1); // +step selalu menaikkan nilai → selalu pop
    // audit D-L6: jepit ke unitTarget — selaras HabitCard di layar Kebiasaan;
    // tanpa clamp, bar optimistis bisa melampaui target sebelum server menjepit.
    const next = Math.min(habit.unitTarget ?? Infinity, (log?.value ?? 0) + habit.unitStep);
    onCheck(next);
  };

  // Un-check (done → todo) bukan momen sukses → tanpa pop.
  const toggleCheck = () => {
    if (!done) setPop((p) => p + 1);
    onCheck();
  };

  return (
    <div
      // Temuan audit PR#4-C: target fokus CTA chip "misi berikutnya" di hero.
      // tabIndex={-1} → div dapat menerima fokus programatik (focus()) agar
      // navigasi keyboard benar-benar berpindah ke baris misi yang dijanjikan.
      id={`agenda-row-${habit.id}`}
      tabIndex={-1}
      className={cn(
        "flex items-center gap-3 rounded-xl border p-2.5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
        done ? "bg-garden-soft border-garden/20" : "bg-card border-border/70"
      )}
    >
      <span className={cn("h-9 w-9 rounded-lg flex items-center justify-center shrink-0", color.soft)}>
        {IconEl}
      </span>
      <div className="min-w-0 flex-1">
        {/* Audit teks 2026-12: nama kebiasaan = label semantik, wajib utuh
            (membungkus, bukan ellipsis) walau panjang. */}
        <p className={cn("text-sm font-bold leading-tight break-words", done && "text-garden-deep")}>{habit.name}</p>
        <p className="text-xs text-muted-foreground break-words leading-snug">
          {isMeasured
            ? `${log?.value ?? 0}/${habit.unitTarget} ${habit.unitLabel}`
            : habit.stackAfter
              ? habit.stackAfter
              : habit.reminderTime
                ? `Pengingat ${habit.reminderTime}`
                : "Kebiasaan harian"}
        </p>
        {isMeasured && (
          <MetricBar value={log?.value ?? 0} max={habit.unitTarget ?? 1} color="var(--primary)" overColor="var(--primary)" height={4} className="mt-1.5" />
        )}
      </div>
      {isMeasured ? (
        <button
          onClick={incr}
          aria-label={`Tambah progres ${habit.name}`}
          className={cn(
            "press h-11 min-w-11 px-2 rounded-xl bg-garden text-white font-bold text-sm flex items-center justify-center gap-1 disabled:opacity-50"
          )}
          disabled={done || checking}
        >
          {/* motion rule check-pop: key=pop → remount span → pop sekali per aksi */}
          <span key={pop} className={cn("inline-flex items-center justify-center", pop > 0 && "check-pop")}>
            {done ? <Check className="h-5 w-5" /> : `+${habit.unitStep}`}
          </span>
        </button>
      ) : (
        <button
          onClick={toggleCheck}
          aria-label={`Tandai ${habit.name} selesai`}
          className={cn(
            "press h-11 w-11 rounded-xl flex items-center justify-center border-2 transition-colors disabled:opacity-60",
            done ? "bg-garden border-garden text-white" : "border-input text-muted-foreground"
          )}
          disabled={checking}
        >
          {/* motion rule check-pop: key=pop → remount span → pop sekali per aksi */}
          <span key={pop} className={cn("inline-flex", pop > 0 && "check-pop")}>
            <Check className="h-5 w-5" strokeWidth={3} />
          </span>
        </button>
      )}
      {log?.status === "rest" && <Pill tone="gold">Jeda</Pill>}
    </div>
  );
});

// ============ Skeleton ============

// Skeleton beranda — meniru tata letak home asli (stacks/shadcn.csv #41:
// skeleton matches content layout): header band, Daily Focus Hero full-width,
// dua tile pendamping 1×1, tile saldo full-span, kartu agenda 3 baris,
// kartu rekap pekan. skeleton-shimmer menggantikan animate-pulse
// (reduced-motion → latar statis, tanpa sweep).
function HomeSkeleton() {
  return (
    <div className="flex flex-col pb-4">
      {/* Header band + Daily Focus Hero full-width + tile pendamping */}
      <div className="bg-garden-soft/30 px-4 pt-[max(1.5rem,env(safe-area-inset-top))] pb-4">
        <div className="h-3 w-40 rounded bg-secondary skeleton-shimmer" />
        <div className="mt-2 h-7 w-2/3 rounded-xl bg-secondary skeleton-shimmer" />
        <div className="mt-4 grid grid-cols-2 gap-2.5">
          {/* Hero lebih tinggi: kolom tanaman + kolom pesan (mirror layout
              hero baru — anti layout-shift saat konten tiba). */}
          <div className="col-span-2 flex h-48 items-center gap-4 rounded-xl bg-secondary skeleton-shimmer p-4">
            <div className="h-24 w-[104px] shrink-0 rounded-lg bg-secondary/70 skeleton-shimmer" />
            <div className="flex-1 space-y-2">
              <div className="h-4 w-3/4 rounded bg-secondary/70 skeleton-shimmer" />
              <div className="h-3 w-1/2 rounded bg-secondary/70 skeleton-shimmer" />
              <div className="h-9 w-2/3 rounded-lg bg-secondary/70 skeleton-shimmer" />
            </div>
          </div>
          <div className="h-32 rounded-xl bg-secondary skeleton-shimmer" />
          <div className="h-32 rounded-xl bg-secondary skeleton-shimmer" />
          <div className="col-span-2 h-28 rounded-xl bg-secondary skeleton-shimmer" />
        </div>
      </div>
      {/* Kartu agenda: judul + 3 baris */}
      <div className="px-4 mt-4">
        <div className="rounded-xl bg-card border border-border/70 p-4">
          <div className="h-4 w-36 rounded bg-secondary skeleton-shimmer" />
          <div className="mt-3 space-y-2">
            <div className="h-14 rounded-xl bg-secondary skeleton-shimmer" />
            <div className="h-14 rounded-xl bg-secondary skeleton-shimmer" />
            <div className="h-14 rounded-xl bg-secondary skeleton-shimmer" />
          </div>
        </div>
      </div>
      {/* Kartu rekap pekan */}
      <div className="px-4 mt-4">
        <div className="rounded-xl bg-card border border-border/70 p-4">
          <div className="h-4 w-28 rounded bg-secondary skeleton-shimmer" />
          <div className="mt-3 grid grid-cols-2 gap-3">
            <div className="h-20 rounded-xl bg-secondary skeleton-shimmer" />
            <div className="h-20 rounded-xl bg-secondary skeleton-shimmer" />
          </div>
        </div>
      </div>
    </div>
  );
}
