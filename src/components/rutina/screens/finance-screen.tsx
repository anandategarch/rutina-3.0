"use client";

import * as React from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "motion/react";
import { CountUp } from "@/components/rutina/count-up";
import {
  Plus,
  Pencil,
  Trash2,
  ChevronLeft,
  ChevronRight,
  ArrowLeftRight,
  Repeat,
  Lightbulb,
  UtensilsCrossed,
  CarFront,
  Receipt,
  ShoppingBag,
  Clapperboard,
  HeartPulse,
  GraduationCap,
  BadgeDollarSign,
  Laptop,
  Gift,
  CircleDollarSign,
  ChartLine,
  TrendingUp,
  TrendingDown,
  Scale,
  Wallet,
  PiggyBank,
  Palmtree,
  ShieldCheck,
  Target,
  CalendarDays,
  AlertTriangle,
  Loader2,
  Search,
  List,
  PieChart as PieChartIcon,
  Home,
  Plane,
  CalendarX2,
  RotateCcw,
  CircleCheck,
  Coins,
  Info,
  MoreVertical,
} from "lucide-react";
import { toast } from "@/lib/rutina/notify";
import { rutinaApi, api } from "@/lib/rutina/api";
import {
  todayStr,
  addDays,
  dayName,
  formatDayMonth,
  formatDayMonthLong,
  monthName,
  formatRupiah,
  formatNumber,
  startOfMonth,
  rangeDays,
  dayOfWeek,
} from "@/lib/rutina/format";
import { ScreenHeader, SectionCard, StatTile, EmptyState, Pill, ShowAllToggle } from "@/components/rutina/primitives";
import { LoadErrorState } from "@/components/rutina/load-error-state";
import { AmountInput } from "@/components/rutina/amount-input";
import { SaveButton, useSaveFlow } from "@/components/rutina/save-button";
import { celebrate } from "@/components/rutina/save-pop";
import { SaveErrorBanner } from "@/components/rutina/sheets/field-error";
import { IlloDonutChart, IlloEnvelopeBudget, IlloSavingsJar, IlloSubscriptionLoop, IlloLedgerBook, IlloDailyAllowance } from "@/components/rutina/illustrations";
import { ReceiptDoodle, CoinsDoodle } from "@/components/rutina/editorial";
import {
  CLAY,
  DeltaBadge,
  Donut,
  HBarList,
  MetricBar,
  MiniBars,
  RingStat,
  SAGE,
  SAGE_DEEP,
  Sparkline,
  StackBar,
  TrendLine,
  seriesColor,
} from "@/components/rutina/charts";
import { Skeleton } from "@/components/ui/skeleton";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import { invalidateAfterMutation } from "@/lib/rutina/queries";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import type { Budget, SavingsGoal, Transaction, VaultMisses } from "@/types/rutina";
import { useRutinaStore } from "@/store/rutina";
import { useOverlayHistory } from "@/lib/rutina/overlay-history";
import { cn } from "@/lib/utils";

// ============ Konstanta modul Vault ============

const CATEGORY_ICON: Record<string, React.ElementType> = {
  makan: UtensilsCrossed,
  transport: CarFront,
  tagihan: Receipt,
  belanja: ShoppingBag,
  hiburan: Clapperboard,
  kesehatan: HeartPulse,
  edukasi: GraduationCap,
  gaji: BadgeDollarSign,
  freelance: Laptop,
  hadiah: Gift,
  lainnya: CircleDollarSign,
  // Kategori sistem — hanya dibuat otomatis oleh rekonsiliasi kas (Jaga Catatan)
  penyesuaian: Scale,
};

const CATEGORY_TONE: Record<string, "stone" | "garden" | "studio" | "vault" | "clay" | "gold"> = {
  // Disiplin semantik §1a: GOLD hanya milestone (tujuan tabungan), CLAY
  // hanya risiko/nilai negatif — kategori netral tak boleh meminjam
  // keduanya (audit visual 3.0 P2; selaras kartu Temuan yang memakai clay).
  makan: "studio",
  transport: "studio",
  tagihan: "vault",
  belanja: "stone",
  hiburan: "studio",
  kesehatan: "garden",
  edukasi: "vault",
  gaji: "garden",
  freelance: "garden",
  hadiah: "stone",
  lainnya: "stone",
  penyesuaian: "vault",
};

// Tone tile ikon baris mutasi — soft bg + deep fg per tone (senada toneMap
// primitives): tiap kategori punya identitas warna agar daftar mudah dipindai.
const TONE_ICON: Record<string, string> = {
  stone: "bg-secondary text-foreground",
  garden: "bg-garden-soft text-garden-deep",
  studio: "bg-studio-soft text-studio-deep",
  vault: "bg-vault-soft text-vault-deep",
  gold: "bg-gold-soft text-gold-deep",
  clay: "bg-clay-soft text-clay-deep",
};

const GOAL_ICON: Record<string, React.ElementType> = {
  "piggy-bank": PiggyBank,
  laptop: Laptop,
  palmtree: Palmtree,
  "shield-check": ShieldCheck,
  plane: Plane,
  car: CarFront,
  home: Home,
  gift: Gift,
  target: Target,
  wallet: Wallet,
};

const GOAL_COLOR_VAR: Record<string, string> = {
  vault: "var(--vault)",
  gold: "var(--gold)",
  studio: "var(--studio)",
  garden: "var(--garden)",
  // Alias tone palet Field Notes yang ditulis API/seed (teal|amber|emerald|stone)
  // → var tone UI setara, agar warna ring tujuan tetap konsisten.
  teal: "var(--vault)",
  amber: "var(--gold)",
  emerald: "var(--garden)",
  stone: "var(--studio)",
};

const DAY_SHORT = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];

function catLabel(c: string) {
  return c.charAt(0).toUpperCase() + c.slice(1);
}

const pad2 = (n: number) => String(n).padStart(2, "0");

function patchBudget(id: string, monthlyLimit: number) {
  return api.patch<{ budget: Budget }>(`/api/budgets/${id}`, { monthlyLimit });
}

// ============ Skeleton ============

function FinanceSkeleton() {
  return (
    <div className="flex flex-col gap-4 px-4 pt-3 pb-6">
      <Skeleton className="h-44 rounded-xl" />
      <div className="grid grid-cols-3 gap-3">
        <Skeleton className="h-24 rounded-xl" />
        <Skeleton className="h-24 rounded-xl" />
        <Skeleton className="h-24 rounded-xl" />
      </div>
      <Skeleton className="h-44 rounded-xl" />
      <Skeleton className="h-64 rounded-xl" />
      <Skeleton className="h-64 rounded-xl" />
      <Skeleton className="h-40 rounded-xl" />
      <Skeleton className="h-56 rounded-xl" />
    </div>
  );
}

// ============ Field & aksi dialog ============

function NumberField({
  id,
  label,
  value,
  onChange,
  placeholder,
  prefix,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  prefix?: boolean;
}) {
  // Pemisah ribuan tampil LANGSUNG saat mengetik (AmountInput menjaga caret);
  // nilai tersimpan tetap digit murni — format hanya lapisan tampilan.
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        {prefix && (
          <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-bold text-muted-foreground">Rp</span>
        )}
        <AmountInput
          id={id}
          value={value}
          onValueChange={onChange}
          placeholder={placeholder}
          aria-label={label}
          className={cn(
            "flex h-9 w-full min-w-0 rounded-md border border-input bg-transparent px-3 py-1 text-base shadow-xs outline-none transition-[color,box-shadow] placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/80 md:text-sm",
            prefix && "pl-10",
            "min-h-[44px] tabular"
          )}
        />
      </div>
    </div>
  );
}

// Baris tombol footer drawer: sticky di luar area scroll + safe-area bawah iOS.
// Konfirmasi memakai SaveButton — animasi menyimpan/tersimpan premium.
function DrawerActions({
  onCancel,
  onConfirm,
  confirmLabel,
  pending,
  saved,
  error,
}: {
  onCancel: () => void;
  onConfirm: () => void;
  confirmLabel: string;
  pending?: boolean;
  saved?: boolean;
  /** Galat form/mutasi inline — persisten di atas tombol sampai percobaan berikutnya (ux#138). */
  error?: string | null;
}) {
  const state: "idle" | "saving" | "success" = saved ? "success" : pending ? "saving" : "idle";
  return (
    <div className="border-t border-border/60 bg-background p-4 pb-[max(1rem,env(safe-area-inset-bottom,0px))]">
      <SaveErrorBanner error={error} fallback="Gagal menyimpan — coba lagi" />
      <div className="flex gap-2">
        <Button type="button" variant="outline" onClick={onCancel} className="min-h-[44px] flex-1 rounded-xl">
          Batal
        </Button>
        <SaveButton
          state={state}
          label={confirmLabel}
          onClick={onConfirm}
          className="min-h-[44px] flex-1 w-auto bg-vault text-white"
        />
      </div>
    </div>
  );
}

// ============ Jaga Catatan — Kartu Hari Bolong ============

// Preview daftar hari bolong sebelum tombol disclosure (ux-guidelines #84)
const GAP_PREVIEW = 4;

function HariBolongCard({
  misses,
  isLoading,
  isError,
  onRetry,
  onBackfill,
  onReconcile,
}: {
  misses: VaultMisses | undefined;
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
  /** Buka sheet transaksi dengan tanggal hari bolong terisi (Catat Mundur). */
  onBackfill: (date: string) => void;
  /** Buka drawer rekonsiliasi kas. */
  onReconcile: () => void;
}) {
  const [showAll, setShowAll] = React.useState(false);
  const gapCount = misses?.gapDays.length ?? 0;
  const gapDays = showAll ? (misses?.gapDays ?? []) : (misses?.gapDays ?? []).slice(0, GAP_PREVIEW);

  return (
    <SectionCard
      title="Hari Bolong"
      tone="vault"
      icon={<CalendarX2 className="h-4 w-4 text-vault-deep" />}
      action={
        misses && (
          <Pill tone={gapCount > 0 ? "clay" : "garden"}>
            {gapCount > 0 ? `${gapCount} hari` : "Lengkap"}
          </Pill>
        )
      }
      className="rise-in rise-in-1"
    >
      {isLoading ? (
        <div className="space-y-2">
          <div className="h-16 rounded-xl bg-secondary skeleton-shimmer" />
          <div className="h-11 rounded-xl bg-secondary skeleton-shimmer" />
        </div>
      ) : !misses ? (
        // audit 1-b P0: error penuh hanya saat tidak ada data stale sama sekali;
        // dengan cache, konten tetap dirender dan refetch berjalan latar belakang.
        <div className="flex items-center justify-between gap-3 rounded-xl bg-clay-soft p-3">
          <p className="text-xs font-semibold text-clay-deep">
            {isError ? "Deteksi hari bolong gagal dimuat." : "Deteksi hari bolong belum tersedia."}
          </p>
          <button
            onClick={onRetry}
            className="press min-h-[44px] shrink-0 rounded-lg bg-clay px-3 text-xs font-bold text-white"
          >
            Coba Lagi
          </button>
        </div>
      ) : gapCount === 0 ? (
        <div>
          <div className="flex items-start gap-3 rounded-xl bg-garden-soft p-3">
            <CircleCheck className="h-5 w-5 shrink-0 text-garden-deep" />
            <div className="min-w-0">
              <p className="text-sm font-bold text-garden-deep leading-snug">
                Catatan lengkap — tidak ada hari bolong
              </p>
              <p className="text-xs text-muted-foreground mt-0.5 tabular">
                {misses.trackedDays > 0
                  ? `${misses.trackedDays} hari terakhir semua punya catatan`
                  : "Catat pertamamu hari ini — mulai dari lengkap"}
                {misses.untrackedPct !== null && misses.estimatedUntracked > 0
                  ? ` · estimasi ${formatRupiah(misses.estimatedUntracked, { compact: true })} masih belum pulih`
                  : ""}
              </p>
            </div>
          </div>
          {!misses.todayLogged && (
            <p className="mt-2 px-1 text-xs text-muted-foreground">
              Hari ini belum ada catatan — masih ada waktu sampai tengah malam.
            </p>
          )}
        </div>
      ) : (
        <div>
          {/* Dampak — kuantifikasi lupa catat (jawaban "impact-nya apa?") */}
          <div className="rounded-xl bg-clay-soft p-3">
            <p className="text-xs font-bold uppercase tracking-wide text-clay-deep">
              Dampak lupa catat
            </p>
            <p className="mt-1 text-xl font-bold tabular leading-tight text-clay-deep">
              {formatRupiah(misses.estimatedUntracked, { compact: true })}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-clay-deep/90">
              Perkiraan pengeluaran yang lolos tanpa catatan pada{" "}
              <span className="font-bold">{gapCount} hari bolong</span>
              {misses.untrackedPct !== null && misses.untrackedPct > 0
                ? `, setara ${Math.round(misses.untrackedPct * 100)}% pengeluaran bulan ini. `
                : ". "}
              Anggaran bisa terlihat lebih sehat dari kenyataan, dan saldo dompet
              bisa melenceng dari kas asli.
            </p>
            <p className="mt-1 text-[11px] text-muted-foreground tabular">
              Dasar estimasi: median belanja harian tercatat{" "}
              {formatRupiah(misses.medianDailyExpense, { compact: true })}
            </p>
          </div>

          {/* Daftar hari bolong + treatment Catat Mundur */}
          <div id="hari-bolong-list" className="mt-3 space-y-2">
            {gapDays.map((ds) => (
              <div
                key={ds}
                /* Audit teks 2026-12: baris flex-wrap — di 320px tombol "Catat
                    Mundur" (124px) memecah "November" jadi "Novemb/er" (kolom
                    teks tinggal 58px). Kini teks diberi min-w-[80px] (muat
                    "September"); bila tombol tak muat sebaris, tombol turun
                    ke baris kedua dan tanggal tampil utuh satu baris. */
                className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-xl bg-secondary/50 p-2 pr-2.5"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-clay-soft">
                  <CalendarX2 className="h-4 w-4 text-clay" />
                </span>
                <div className="min-w-[80px] flex-1">
                  {/* Tanggal hari bolong — selalu terbaca penuh (judul baris). */}
                  <p className="text-sm font-bold leading-tight break-words">{formatDateIDRow(ds)}</p>
                  <p className="text-xs text-muted-foreground">Tanpa satu pun catatan</p>
                </div>
                <button
                  onClick={() => onBackfill(ds)}
                  className="press inline-flex min-h-[44px] shrink-0 items-center gap-1 rounded-full bg-vault-soft px-3 text-xs font-bold text-vault-deep ml-auto"
                  aria-label={`Catat mundur untuk ${formatDateIDRow(ds)}`}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Catat Mundur
                </button>
              </div>
            ))}
            <ShowAllToggle
              total={gapCount}
              visibleCount={showAll ? gapCount : Math.min(gapCount, GAP_PREVIEW)}
              expanded={showAll}
              onToggle={() => setShowAll((v) => !v)}
              controlsId="hari-bolong-list"
            />
          </div>

          {/* Runtun pencatatan + treatment utama */}
          <div className="mt-3 flex items-center justify-between gap-2 rounded-xl bg-secondary px-3 py-2.5">
            <p className="text-xs text-muted-foreground">
              Runtun pencatatan{" "}
              <span className="font-bold text-vault-deep tabular">{misses.logStreak} hari</span>
              {misses.todayLogged ? " · hari ini sudah tercatat" : " · hari ini belum"}
            </p>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {!misses.todayLogged && (
              <button
                onClick={() => onBackfill(misses.today)}
                className="press inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-vault px-4 text-sm font-bold text-white"
              >
                <Plus className="h-4 w-4" />
                Catat Hari Ini
              </button>
            )}
            <button
              onClick={onReconcile}
              className={cn(
                "press inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-vault/30 bg-vault-soft px-4 text-sm font-bold text-vault-deep"
              )}
            >
              <Scale className="h-4 w-4" />
              Rekonsiliasi Kas
            </button>
          </div>
        </div>
      )}
    </SectionCard>
  );
}

/** "19 November" — judul baris daftar hari bolong: nama bulan PENUH
 *  (aturan §format docs/DESIGN.md: daftar rincian wajib bulan lengkap). */
function formatDateIDRow(s: string) {
  return formatDayMonthLong(s);
}

// ============ Baris transaksi (di-memo) ============

// Di-memo agar mengetik di kotak pencarian tidak me-render ulang setiap baris;
// prop harus referensi stabil: t dari useMemo groups, onDelete dari useCallback.
const TxRow = React.memo(function TxRow({
  t,
  deletePending,
  onDelete,
  onEdit,
}: {
  t: Transaction;
  deletePending: boolean;
  onDelete: (t: Transaction) => void;
  /** audit P2: koreksi transaksi langsung dari daftar (tanpa hapus-buat ulang). */
  onEdit: (t: Transaction) => void;
}) {
  const Icon = CATEGORY_ICON[t.category] ?? CircleDollarSign;
  const isIncome = t.type === "income";
  const isTransfer = t.type === "transfer";
  const catTone = CATEGORY_TONE[t.category] ?? "stone";
  // audit P3 #9: konfirmasi hapus = layer Back tersendiri (dulu trigger tak
  // terkontrol — Back tidak pernah menutupnya).
  const [confirmDelete, setConfirmDelete] = React.useState(false);
  useOverlayHistory(confirmDelete, () => setConfirmDelete(false));
  // Satu tombol aksi (menu) — dua tombol 44px permanen menelan ±88px di
  // 320px sehingga teks ledger kolaps; menu membuka strip aksi di baris
  // bawah (target tetap 44px) — pola sama dengan baris lain yang lebih lapang.
  const [actionsOpen, setActionsOpen] = React.useState(false);
  const txLabel = t.note ?? catLabel(t.category);
  return (
    <div className="flex flex-wrap items-center gap-3 py-2.5">
      {/* Tile kategori ber-tone (redesain mutasi): tiap kategori tampil dengan
          soft tone-nya sendiri — daftar lebih mudah dipindai tanpa kartu baru. */}
      <span
        className={cn(
          "flex h-10 w-10 shrink-0 items-center justify-center rounded-lg",
          TONE_ICON[isIncome ? "garden" : isTransfer ? "vault" : catTone]
        )}
      >
        {isTransfer ? <ArrowLeftRight className="h-4 w-4" /> : <Icon className="h-4 w-4" />}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          {/* Audit teks 2026-12: catatan/kategori transaksi = label semantik
              wajib utuh (membungkus), ikon berulang shrink-0. */}
          <span className="min-w-0 break-words leading-snug text-sm font-semibold">{t.note ?? catLabel(t.category)}</span>
          {t.recurring !== "none" && <Repeat className="h-3 w-3 shrink-0 text-muted-foreground" />}
        </div>
        {/* Baris meta membungkus alih-alih berbagi satu garis — dulu Pill
            max-w-55% + nama dompet di 320px pecah per-huruf (audit P1). */}
        <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-muted-foreground">
          {!isTransfer && (
            <Pill tone={catTone} className="min-w-0 max-w-[55%] px-1.5 py-0.5">
              {/* Kategori dalam pill membungkus 2 baris alih-alih terpotong. */}
              <span className="whitespace-normal break-words leading-tight">{catLabel(t.category)}</span>
            </Pill>
          )}
          <span className="min-w-0 break-words leading-snug">
            {isTransfer
              ? `${t.wallet?.name ?? "?"} → ${t.toWallet?.name ?? "?"}`
              : t.wallet?.name}
          </span>
        </div>
      </div>
      <span
        className={cn(
          "shrink-0 whitespace-nowrap text-sm font-bold tabular",
          isIncome ? "text-garden" : isTransfer ? "text-vault" : "text-clay"
        )}
      >
        {isIncome ? "+" : isTransfer ? "" : "−"}
        {formatRupiah(t.amount, { compact: true })}
      </span>
      <button
        onClick={() => setActionsOpen((v) => !v)}
        aria-expanded={actionsOpen}
        className="press flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-secondary"
        aria-label={`Aksi transaksi ${txLabel}`}
      >
        <MoreVertical className="h-4 w-4" />
      </button>
      {actionsOpen && (
        <div className="flex basis-full items-center justify-end gap-2 pt-1">
          <button
            onClick={() => {
              setActionsOpen(false);
              onEdit(t);
            }}
            className="press inline-flex h-11 items-center gap-1.5 rounded-xl bg-secondary px-3.5 text-xs font-bold text-foreground"
            aria-label={`Ubah transaksi ${txLabel}`}
          >
            <Pencil className="h-3.5 w-3.5" /> Ubah
          </button>
          <button
            onClick={() => setConfirmDelete(true)}
            className="press inline-flex h-11 items-center gap-1.5 rounded-xl bg-clay-soft px-3.5 text-xs font-bold text-clay-deep"
            aria-label={`Hapus transaksi ${txLabel}`}
          >
            <Trash2 className="h-3.5 w-3.5" /> Hapus
          </button>
        </div>
      )}
      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus transaksi ini?</AlertDialogTitle>
            <AlertDialogDescription className="break-words">
              Transaksi &quot;{t.note ?? catLabel(t.category)}&quot; ({formatRupiah(t.amount)}) akan dihapus
              permanen dan saldo dompet akan disesuaikan.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="min-h-[44px] rounded-xl">Batal</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => onDelete(t)}
              disabled={deletePending}
              className="min-h-[44px] rounded-xl bg-destructive text-white hover:bg-destructive/90"
            >
              {deletePending && <Loader2 className="h-4 w-4 animate-spin" />}
              {deletePending ? "Menghapus…" : "Hapus"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
});

// ============ Anggaran Hari Ini — jatah harian + rekomendasi ============

type DailyAllowanceData = {
  /** Hari tersisa bulan berjalan (termasuk hari ini). */
  daysLeft: number;
  /** Jatah harian = sisa dasar anggaran bulan ÷ hari tersisa. */
  jatah: number;
  /** Total pengeluaran hari ini (WIB). */
  spentToday: number;
  /** jatah − terpakai hari ini. */
  sisaHariIni: number;
  /** Aman per kategori anggaran (maks 2, sisa terbesar). */
  catDaily: { category: string; sisa: number; daily: number }[];
  /** Rata-rata pengeluaran/hari bulan berjalan (ritme). */
  pacePerDay: number;
};

function DailyAllowanceCard({
  data,
  onMakeBudget,
}: {
  data: DailyAllowanceData | null;
  onMakeBudget: () => void;
}) {
  // Rekomendasi dibangun dari data nyata — urutan: status jatah hari ini,
  // aman per kategori anggaran (maks 2), ritme bulan berjalan (total maks 3).
  const recs = React.useMemo(() => {
    type Rec = { icon: React.ElementType; tone: "garden" | "clay" | "vault"; text: string };
    if (!data) return [] as Rec[];
    const out: Rec[] = [];
    if (data.jatah <= 0) {
      out.push({
        icon: AlertTriangle,
        tone: "clay",
        text: "Sisa anggaran bulan ini sudah habis — jatah hari ini Rp 0. Prioritaskan pengeluaran esensial saja ya.",
      });
    } else if (data.spentToday === 0) {
      out.push({
        icon: CircleCheck,
        tone: "garden",
        text: `Belum ada pengeluaran hari ini — jatah ${formatRupiah(data.jatah, { compact: true })} masih utuh.`,
      });
    } else if (data.sisaHariIni >= 0) {
      out.push({
        icon: CircleCheck,
        tone: "garden",
        text: `Hari ini masih boleh belanja sekitar ${formatRupiah(data.sisaHariIni, { compact: true })} lagi.`,
      });
    } else {
      out.push({
        icon: AlertTriangle,
        tone: "clay",
        text: `Jatah hari ini sudah lewat ${formatRupiah(-data.sisaHariIni, { compact: true })} — coba tahan belanja sampai besok ya.`,
      });
    }
    for (const c of data.catDaily) {
      const Icon = CATEGORY_ICON[c.category] ?? CircleDollarSign;
      if (c.sisa <= 0) {
        out.push({
          icon: Icon,
          tone: "clay",
          text: `${catLabel(c.category)}: anggaran bulan ini habis — hindari kategori ini sisanya bulan.`,
        });
      } else {
        out.push({
          icon: Icon,
          tone: "vault",
          text: `${catLabel(c.category)}: aman sekitar ${formatRupiah(Math.round(c.daily), { compact: true })} per hari selama ${data.daysLeft} hari lagi.`,
        });
      }
    }
    if (out.length < 3 && data.pacePerDay > 0 && data.jatah > 0) {
      if (data.pacePerDay > data.jatah * 1.15) {
        out.push({
          icon: TrendingUp,
          tone: "clay",
          text: `Ritme belanja ${formatRupiah(data.pacePerDay, { compact: true })} per hari — lebih cepat dari jatah ${formatRupiah(data.jatah, { compact: true })} per hari.`,
        });
      } else if (data.pacePerDay < data.jatah * 0.85) {
        out.push({
          icon: TrendingDown,
          tone: "garden",
          text: `Ritme belanja ${formatRupiah(data.pacePerDay, { compact: true })} per hari — masih di bawah jatah, pertahankan.`,
        });
      }
    }
    return out.slice(0, 3);
  }, [data]);

  return (
    <SectionCard
      title="Anggaran Hari Ini"
      icon={<Coins className="h-4 w-4 text-vault-deep" />}
      tone="vault"
      className="rise-in"
      action={data ? <Pill tone="vault">{data.daysLeft} hari lagi</Pill> : undefined}
    >
      {data === null ? (
        <EmptyState
          icon={<Coins className="h-6 w-6" />}
          illustration={<IlloDailyAllowance className="mx-auto" />}
          title="Belum ada dasar anggaran"
          description="Pasang anggaran bulanan atau catat pemasukan bulan ini supaya jatah belanja harian bisa dihitung."
          action={
            <Button
              onClick={onMakeBudget}
              className="min-h-[44px] rounded-xl bg-vault text-white hover:bg-vault-deep"
            >
              Buat Anggaran
            </Button>
          }
        />
      ) : (
        <>
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Sisa belanja hari ini
            </p>
            <p
              className={cn(
                "mt-1 min-w-0 break-words text-2xl font-bold tabular leading-tight sm:text-3xl",
                data.sisaHariIni >= 0 ? "text-garden" : "text-clay"
              )}
            >
              <CountUp value={data.sisaHariIni} format={(v) => formatRupiah(Math.round(v))} />
            </p>
          </div>
          <MetricBar
            value={data.spentToday}
            max={Math.max(1, data.jatah)}
            height={8}
            color={SAGE}
            overColor={CLAY}
            className="mt-3"
            label={`Terpakai hari ini ${formatRupiah(data.spentToday)} dari jatah harian ${formatRupiah(data.jatah)}`}
          />
          <div className="mt-1.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs text-muted-foreground">
            <span>
              Jatah harian{" "}
              <span className="font-bold tabular text-foreground">
                {formatRupiah(data.jatah, { compact: true })}
              </span>
            </span>
            <span>
              Terpakai hari ini{" "}
              <span className="font-bold tabular text-clay">
                {formatRupiah(data.spentToday, { compact: true })}
              </span>
            </span>
          </div>
          {/* Garis kuitansi — bahasa Personal Ledger, senada hero saldo. */}
          <div className="mt-3 border-t border-dashed border-border pt-3">
            <p className="text-xs font-bold text-foreground">Rekomendasi hari ini</p>
            <div className="mt-2 space-y-2">
              {recs.map((r) => {
                const Icon = r.icon;
                return (
                  <div
                    key={r.text.slice(0, 48)}
                    className={cn(
                      "flex items-start gap-2.5 rounded-xl p-3",
                      r.tone === "garden"
                        ? "bg-garden-soft"
                        : r.tone === "clay"
                          ? "bg-clay-soft"
                          : "bg-vault-soft"
                    )}
                  >
                    <Icon
                      className={cn(
                        "mt-0.5 h-4 w-4 shrink-0",
                        r.tone === "garden"
                          ? "text-garden-deep"
                          : r.tone === "clay"
                            ? "text-clay"
                            : "text-vault-deep"
                      )}
                    />
                    <p className="min-w-0 break-words text-sm leading-relaxed text-foreground/90">{r.text}</p>
                  </div>
                );
              })}
            </div>
          </div>
          {/* Aksen penutup kartu (koin) — dekoratif, tidak bersanding dengan angka. */}
          <div className="mt-2 flex justify-end" aria-hidden="true">
            <CoinsDoodle className="h-10 w-[64px]" />
          </div>
        </>
      )}
    </SectionCard>
  );
}

// ============ FinanceScreen ============

export default function FinanceScreen() {
  const qc = useQueryClient();
  // CTA EmptyState → sheet aksi cepat (pola yang sama dengan layar Fitness/Profil)
  const openQuickAction = useRutinaStore((s) => s.setQuickAction);
  // Jaga Catatan — Catat Mundur membuka sheet transaksi dengan tanggal hari bolong
  const openTransactionSheet = useRutinaStore((s) => s.openTransactionSheet);

  const qTx = useQuery({ queryKey: ["transactions"], queryFn: rutinaApi.transactions });
  const qWallets = useQuery({ queryKey: ["wallets"], queryFn: rutinaApi.wallets });
  const qBudgets = useQuery({ queryKey: ["budgets"], queryFn: rutinaApi.budgets });
  const qGoals = useQuery({ queryKey: ["goals"], queryFn: rutinaApi.goals });
  // Kategori anggaran: pengeluaran murni-DB (prinsip sama dengan lembar
  // transaksi). staleTime 5 menit — daftar jarang berubah.
  const qCats = useQuery({
    queryKey: ["fin-categories"],
    queryFn: rutinaApi.finCategories,
    staleTime: 5 * 60_000,
  });
  // Jaga Catatan — deteksi hari bolong (self-contained: kartu menangani loading/error sendiri)
  const qMisses = useQuery({ queryKey: ["vault-misses"], queryFn: rutinaApi.vaultMisses, staleTime: 30_000 });

  // useMemo agar array stabil antar render (tidak menggunggung deps effect/memo lain)
  const transactions = React.useMemo(() => qTx.data?.transactions ?? [], [qTx.data]);

  // ===== Tren bulanan 6 bulan (deep dive) — dihitung dari seluruh transaksi =====
  // Bulan berjalan (WIB) dihitung s.d. hari ini; bulan sebelumnya penuh.
  const monthlyTrend = React.useMemo(() => {
    const t = todayStr();
    const [ty, tmon] = t.split("-").map(Number);
    return Array.from({ length: 6 }, (_, k) => {
      const abs = ty * 12 + (tmon - 1) - (5 - k);
      const y = Math.floor(abs / 12);
      const m = (abs % 12) + 1;
      const ym = `${y}-${String(m).padStart(2, "0")}`;
      let income = 0;
      let expense = 0;
      for (const tx of transactions) {
        if (!tx.date.startsWith(ym)) continue;
        if (tx.type === "income") income += tx.amount;
        else if (tx.type === "expense") expense += tx.amount;
      }
      const round2 = (n: number) => Math.round(n * 100) / 100;
      return {
        month: ym,
        label: monthName(m - 1, true),
        // Nama bulan lengkap untuk heading/daftar rincian (aturan format:
        // judul periode wajib nama penuh — "November", bukan "Nov").
        labelLong: monthName(m - 1),
        income: round2(income),
        expense: round2(expense),
        net: round2(income - expense),
      };
    });
  }, [transactions]);
  const [showAllMonthly, setShowAllMonthly] = React.useState(false);
  const monthNow = monthlyTrend[monthlyTrend.length - 1];
  const monthPrev = monthlyTrend[monthlyTrend.length - 2];
  const expenseDelta =
    monthPrev && monthPrev.expense > 0
      ? Math.round(((monthNow.expense - monthPrev.expense) / monthPrev.expense) * 100)
      : null;
  const hasMonthlyData = monthlyTrend.some((m) => m.income > 0 || m.expense > 0);
  const wallets = React.useMemo(() => qWallets.data?.wallets ?? [], [qWallets.data]);
  const budgets = React.useMemo(() => qBudgets.data?.budgets ?? [], [qBudgets.data]);
  const goals = React.useMemo(() => qGoals.data?.goals ?? [], [qGoals.data]);
  const loading = qTx.isLoading || qWallets.isLoading || qBudgets.isLoading || qGoals.isLoading;

  // ---- Status gagal muat (ikuti pola layar Beranda) ----
  // audit 1-b P0: layar penuh error hanya jika TIDAK ada data stale sama
  // sekali; React Query v5 menyimpan data sukses terakhir saat refetch gagal.
  const allFailed =
    qTx.isError &&
    !qTx.data &&
    qWallets.isError &&
    !qWallets.data &&
    qBudgets.isError &&
    !qBudgets.data &&
    qGoals.isError &&
    !qGoals.data;
  const anyFailed = qTx.isError || qWallets.isError || qBudgets.isError || qGoals.isError;
  const retryFailed = () => {
    if (qTx.isError) qTx.refetch();
    if (qWallets.isError) qWallets.refetch();
    if (qBudgets.isError) qBudgets.refetch();
    if (qGoals.isError) qGoals.refetch();
  };

  // ---- Dialog & form states ----
  const [walletOpen, setWalletOpen] = React.useState(false);
  const [wName, setWName] = React.useState("");
  // Galat tiap drawer form keuangan kini INLINE di footer (ux#138) — bukan toast:
  // pesan tetap terlihat sampai percobaan berikutnya, hilang saat drawer ditutup.
  const [walletError, setWalletError] = React.useState<string | null>(null);
  const [wType, setWType] = React.useState("cash");
  const [wInit, setWInit] = React.useState("");

  const [editBudget, setEditBudget] = React.useState<Budget | null>(null);
  const [editBudgetError, setEditBudgetError] = React.useState<string | null>(null);
  const [bLimit, setBLimit] = React.useState("");

  // ===== Anggaran baru (bug fix: sebelumnya TIDAK ADA UI tambah anggaran —
  // POST /api/budgets hanya bisa dipanggil manual, layar hanya punya edit/hapus) =====
  const [newBudgetOpen, setNewBudgetOpen] = React.useState(false);
  const [bCategory, setBCategory] = React.useState("");
  const [newBudgetError, setNewBudgetError] = React.useState<string | null>(null);
  const [bNewLimit, setBNewLimit] = React.useState("");

  // Opsi kategori anggaran: kategori pengeluaran DB + kategori anggaran yang
  // sudah ada (mis. "lainnya" dari data lama) agar upsert tetap bisa dipakai.
  const budgetCategoryOptions = React.useMemo(() => {
    const set = new Set<string>();
    for (const b of budgets) set.add(b.category);
    for (const c of qCats.data?.categories ?? []) {
      if (!c.archived && c.type === "expense") set.add(c.name);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [budgets, qCats.data]);

  // Default kategori saat drawer dibuka / daftar termuat; bersihkan pilihan
  // yang tak lagi valid.
  React.useEffect(() => {
    if (!newBudgetOpen) return;
    setBCategory((cur) =>
      budgetCategoryOptions.length === 0
        ? ""
        : budgetCategoryOptions.includes(cur)
          ? cur
          : budgetCategoryOptions[0]
    );
  }, [newBudgetOpen, budgetCategoryOptions]);

  const newBudgetSave = useSaveFlow(() => {
    setNewBudgetOpen(false);
    setBCategory("");
    setBNewLimit("");
  });
  const createBudget = useMutation({
    mutationFn: (body: { category: string; monthlyLimit: number }) => rutinaApi.createBudget(body),
    onSuccess: () => {
      celebrate({ title: "Anggaran tersimpan", tone: "vault" });
      // POST /api/budgets bersifat upsert — sukses juga berarti limit kategori
      // yang sudah ada ikut diperbarui.
      invalidateAfterMutation(qc, ["budgets"]);
      newBudgetSave.complete();
    },
    onError: (e: Error) => setNewBudgetError(e.message),
  });

  const [contribGoal, setContribGoal] = React.useState<SavingsGoal | null>(null);
  const [gAmount, setGAmount] = React.useState("");
  const [contribError, setContribError] = React.useState<string | null>(null);

  const [newGoalOpen, setNewGoalOpen] = React.useState(false);
  const [goalError, setGoalError] = React.useState<string | null>(null);
  const [gName, setGName] = React.useState("");
  const [gTarget, setGTarget] = React.useState("");
  const [gDeadline, setGDeadline] = React.useState("");

  // ---- Mutasi states ----
  // audit P3 ("pertahankan filter pencarian dan bulan"): tahun/bulan/tipe/
  // pencarian hidup di store global — sebelumnya useState lokal yang selalu
  // reset setiap kali layar Keuangan di-unmount (berpindah modul). Nilai awal
  // tetap dari tanggal WIB (todayStr, audit D-M8: perangkat non-WIB dekat
  // tengah malam tanggal 1 menampilkan bulan salah).
  const financeView = useRutinaStore((s) => s.financeView);
  const setFinanceView = useRutinaStore((s) => s.setFinanceView);
  const viewYear = financeView.year;
  const viewMonthIdx = financeView.monthIdx; // 0-based
  const typeFilter = financeView.typeFilter;
  const searchInput = financeView.search;

  // Debounce tetap lokal: nilai input disimpan ke store; hasil debounce
  // di-seed dari nilai tersimpan saat kembali ke layar supaya daftar tidak
  // "kedip" tanpa filter selama 300ms pertama.
  const [search, setSearch] = React.useState(() => searchInput.trim().toLowerCase());

  React.useEffect(() => {
    const t = setTimeout(() => setSearch(searchInput.trim().toLowerCase()), 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  // ux-guidelines #84: pratinjau daftar mutasi dibatasi, sisanya via disclosure "Lihat semua"
  const [showAllTx, setShowAllTx] = React.useState(false);

  // Disclosure direset ke tertutup saat filter bulan/tipe/pencarian berubah
  React.useEffect(() => {
    setShowAllTx(false);
  }, [viewYear, viewMonthIdx, typeFilter, search]);

  const shiftMonth = (delta: number) => {
    const d = new Date(viewYear, viewMonthIdx + delta, 1);
    setFinanceView({ year: d.getFullYear(), monthIdx: d.getMonth() });
  };

  // ---- Mutations ----
  // Animasi simpan per drawer: sukses ditahan ±1,1 dtk lalu drawer menutup + form reset.
  const walletSave = useSaveFlow(() => {
    setWalletOpen(false);
    setWName("");
    setWType("cash");
    setWInit("");
    setWalletError(null);
  });
  const createWallet = useMutation({
    mutationFn: (body: Record<string, unknown>) => rutinaApi.createWallet(body),
    onSuccess: () => {
      celebrate({ title: "Dompet ditambahkan", tone: "vault" });
      invalidateAfterMutation(qc, ["wallets"]);
      walletSave.complete();
    },
    onError: (e: Error) => setWalletError(e.message),
  });

  // Undo hapus transaksi (pola profesional): hapus tidak lagi tak-terulangkan.
  // Toast menyediakan tombol "Urungkan" 7 dtk — dibatalkan berarti transaksi
  // dibuat ulang 1:1 dari payload asli (saldo dompet derived, aman).
  const deleteTx = useMutation({
    mutationFn: (t: Transaction) => rutinaApi.deleteTransaction(t.id),
    onSuccess: (_res, t) => {
      celebrate({
        kind: "delete",
        title: "Transaksi dihapus",
        sub: "Catatan keluar dari buku kas",
        tone: "vault",
      });
      // audit D-H3: penghapusan transaksi mengubah spent anggaran & status
      // hari bolong (Jaga Catatan) — tanpa keys ini kartu Anggaran/Hari Bolong
      // menampilkan angka lama sampai user pindah tab (staleTime 15-30 dtk,
      // refetchOnWindowFocus off, layar tetap terpasang).
      invalidateAfterMutation(qc, ["transactions", "wallets", "budgets", "vault-misses"]);
      toast.info("Transaksi dihapus", {
        description: "Masih bisa dikembalikan sekejap.",
        duration: 7000,
        action: {
          label: "Urungkan",
          onClick: () => undoDeleteTx.mutate(t),
        },
      });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const undoDeleteTx = useMutation({
    mutationFn: (t: Transaction) =>
      rutinaApi.createTransaction({
        type: t.type,
        amount: t.amount,
        category: t.category,
        walletId: t.walletId,
        toWalletId: t.toWalletId ?? undefined,
        date: t.date,
        note: t.note ?? undefined,
        recurring: t.recurring,
      }),
    onSuccess: () => {
      toast.dismiss();
      celebrate({ kind: "restore", title: "Transaksi dikembalikan", sub: "Tercatat kembali apa adanya", tone: "vault" });
      invalidateAfterMutation(qc, ["transactions", "wallets", "budgets", "vault-misses"]);
    },
    onError: (e: Error) => toast.error(`Urungkan gagal: ${e.message}`),
  });

  // Referensi stabil untuk TxRow yang di-memo (mutate React Query v5 identik antar render)
  const mutateDeleteTx = deleteTx.mutate;
  const onDeleteTx = React.useCallback((t: Transaction) => mutateDeleteTx(t), [mutateDeleteTx]);

  // audit P2: edit transaksi dari daftar — buka sheet yang sama dalam mode ubah.
  const editTransaction = useRutinaStore((s) => s.editTransaction);
  const onEditTx = React.useCallback((t: Transaction) => editTransaction(t), [editTransaction]);

  const editBudgetSave = useSaveFlow(() => setEditBudget(null));
  const updateBudget = useMutation({
    mutationFn: ({ id, monthlyLimit }: { id: string; monthlyLimit: number }) => patchBudget(id, monthlyLimit),
    onSuccess: () => {
      celebrate({ title: "Limit anggaran diperbarui", tone: "vault" });
      invalidateAfterMutation(qc, ["budgets"]);
      editBudgetSave.complete();
    },
    onError: (e: Error) => setEditBudgetError(e.message),
  });

  const contribSave = useSaveFlow(() => {
    setContribGoal(null);
    setGAmount("");
  });
  // Kontribusi dana memakai DELTA (server increment atomik) — dua ketukan cepat
  // tidak lagi saling menimpa seperti read-modify-write dari cache.
  const contributeGoal = useMutation({
    mutationFn: ({ id, contribution }: { id: string; contribution: number }) =>
      rutinaApi.contributeToGoal(id, contribution),
    onSuccess: () => {
      celebrate({ title: "Dana ditambahkan ke tujuan", tone: "vault" });
      invalidateAfterMutation(qc, ["goals"]);
      contribSave.complete();
    },
    onError: (e: Error) => setContribError(e.message),
  });

  const goalSave = useSaveFlow(() => {
    setNewGoalOpen(false);
    setGName("");
    setGTarget("");
    setGDeadline("");
    setGoalError(null);
  });
  const createGoal = useMutation({
    mutationFn: (body: Record<string, unknown>) => rutinaApi.createGoal(body),
    onSuccess: () => {
      celebrate({ title: "Tujuan tabungan dibuat", tone: "vault" });
      invalidateAfterMutation(qc, ["goals"]);
      goalSave.complete();
    },
    onError: (e: Error) => setGoalError(e.message),
  });

  const deleteBudget = useMutation({
    mutationFn: (id: string) => api.delete<{ ok: boolean }>(`/api/budgets/${id}`),
    onSuccess: () => {
      celebrate({
        kind: "delete",
        title: "Anggaran dihapus",
        sub: "Limit kategori dilepas",
        tone: "vault",
      });
      invalidateAfterMutation(qc, ["budgets"]);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  // ============ Jaga Catatan: Rekonsiliasi kas ============
  const [reconOpen, setReconOpen] = React.useState(false);
  const [reconError, setReconError] = React.useState<string | null>(null);
  const [reconWalletId, setReconWalletId] = React.useState("");
  const [reconActual, setReconActual] = React.useState("");
  const reconWallets = React.useMemo(() => wallets.filter((w) => !w.archived), [wallets]);

  // ===== audit P3 #9: Back menutup drawer/dialog lokal layar Keuangan =====
  // Enam drawer modal di layar ini (Dompet Baru, Rekonsiliasi, Edit Limit,
  // Anggaran Baru, Tambah Dana, Tujuan Baru) masing-masing layer Back —
  // dulu Back selalu meninggalkan aplikasi walau drawer terbuka.
  useOverlayHistory(walletOpen, () => setWalletOpen(false));
  useOverlayHistory(reconOpen, () => setReconOpen(false));
  useOverlayHistory(!!editBudget, () => setEditBudget(null));
  useOverlayHistory(newBudgetOpen, () => setNewBudgetOpen(false));
  useOverlayHistory(!!contribGoal, () => setContribGoal(null));
  useOverlayHistory(newGoalOpen, () => setNewGoalOpen(false));
  // Konfirmasi hapus anggaran (inline di daftar): satu layer untuk dialog
  // aktif — id anggaran yang dikonfirmasi, null = tertutup.
  const [confirmBudgetId, setConfirmBudgetId] = React.useState<string | null>(null);
  useOverlayHistory(confirmBudgetId !== null, () => setConfirmBudgetId(null));

  // Saat drawer dibuka, default dompet = dompet aktif pertama
  React.useEffect(() => {
    if (!reconOpen) return;
    setReconWalletId((cur) =>
      cur && reconWallets.some((w) => w.id === cur) ? cur : (reconWallets[0]?.id ?? "")
    );
  }, [reconOpen, reconWallets]);

  const reconSave = useSaveFlow(() => {
    setReconOpen(false);
    setReconActual("");
  });
  const reconcileWallet = useMutation({
    mutationFn: ({ id, actualBalance }: { id: string; actualBalance: number }) =>
      rutinaApi.reconcileWallet(id, actualBalance),
    onSuccess: (res) => {
      if (res.reconciled) {
        celebrate({
          title: "Saldo direkonsiliasi",
          sub: `Selisih ${formatRupiah(Math.abs(res.delta))} dicatat sebagai penyesuaian`,
          tone: "vault",
        });
      } else {
        celebrate({
          title: "Saldo sudah cocok",
          sub: "Kas asli sama dengan catatan — tidak ada selisih",
          tone: "vault",
        });
      }
      invalidateAfterMutation(qc, ["wallets", "transactions", "vault-misses", "budgets"]);
      reconSave.complete();
    },
    // Galat rekonsiliasi INLINE di footer drawer (bukan toast) — isi senyap
    // bisa MENGHAPUS saldo; pesannya harus menempel sampai diperbaiki.
    onError: (e: Error) => setReconError(e.message),
  });

  const submitRecon = () => {
    // audit D-H2: input kosong = Number("") = 0 — tanpa guard ini, tap
    // "Rekonsiliasi" tanpa mengisi nominal mengirim saldo asli 0 dan
    // MENGHAPUS seluruh saldo dompet lewat transaksi penyesuaian.
    if (reconActual.trim() === "") {
      setReconError("Isi saldo kas asli yang kamu hitung");
      return;
    }
    const amount = Number(reconActual);
    if (!reconWalletId) {
      setReconError("Pilih dompet dulu");
      return;
    }
    if (!Number.isFinite(amount) || amount < 0) {
      setReconError("Isi saldo kas asli yang kamu hitung");
      return;
    }
    setReconError(null);
    reconcileWallet.mutate({ id: reconWalletId, actualBalance: amount });
  };

  // ============ Agregasi (useMemo) ============

  const totalBalance = React.useMemo(
    () => wallets.reduce((a, w) => a + (w.balance ?? w.initialBalance), 0),
    [wallets]
  );

  // Baris dompet: saldo + proporsi + warna ramp sage (untuk StackBar proporsi & dot chip)
  const walletRows = React.useMemo(() => {
    const positiveSum = wallets.reduce((a, w) => a + Math.max(0, w.balance ?? w.initialBalance), 0) || 1;
    return wallets.map((w, i) => {
      const balance = w.balance ?? w.initialBalance;
      return {
        id: w.id,
        name: w.name,
        balance,
        share: balance > 0 ? balance / positiveSum : 0,
        color: seriesColor(i),
      };
    });
  }, [wallets]);

  const monthTotals = React.useMemo(() => {
    const prefix = startOfMonth(todayStr()).slice(0, 7);
    let income = 0;
    let expense = 0;
    let count = 0;
    for (const t of transactions) {
      if (!t.date.startsWith(prefix)) continue;
      if (t.type === "income") income += t.amount;
      else if (t.type === "expense") expense += t.amount;
      if (t.type !== "transfer") count += 1;
    }
    return { income, expense, net: income - expense, count };
  }, [transactions]);

  const cashflow = React.useMemo(() => {
    const today = todayStr();
    const days = rangeDays(addDays(today, -29), today);
    const map = new Map(days.map((d) => [d, { income: 0, expense: 0 }]));
    for (const t of transactions) {
      const slot = map.get(t.date);
      if (!slot) continue;
      if (t.type === "income") slot.income += t.amount;
      else if (t.type === "expense") slot.expense += t.amount;
    }
    return days.map((d) => ({
      date: d,
      label: formatDayMonth(d),
      income: map.get(d)?.income ?? 0,
      expense: map.get(d)?.expense ?? 0,
    }));
  }, [transactions]);

  // Tren saldo bersih 30 hari: estimasi saldo harian, berakhir tepat di total saldo hari ini
  const balanceTrend = React.useMemo(() => {
    const netByDate = new Map<string, number>();
    for (const t of transactions) {
      if (t.type === "transfer") continue;
      netByDate.set(t.date, (netByDate.get(t.date) ?? 0) + (t.type === "income" ? t.amount : -t.amount));
    }
    const days = rangeDays(addDays(todayStr(), -29), todayStr());
    let futureNet = 0;
    const series: number[] = [];
    for (let i = days.length - 1; i >= 0; i--) {
      futureNet += netByDate.get(days[i]) ?? 0;
      series.unshift(totalBalance - futureNet);
    }
    const prev = series[0] ?? 0;
    const deltaPct = prev !== 0 ? ((totalBalance - prev) / Math.abs(prev)) * 100 : null;
    return { series, deltaPct };
  }, [transactions, totalBalance]);

  // Arus kas bersih 30 hari vs periode 30 hari sebelumnya
  const net30 = React.useMemo(() => cashflow.reduce((a, c) => a + c.income - c.expense, 0), [cashflow]);

  // Mini bar 7 hari terakhir untuk tile bulan berjalan (visual di bawah angka)
  const last7Cashflow = cashflow.slice(-7);
  const last7IncomeBars = last7Cashflow.map((c) => ({ label: c.date.slice(8, 10), value: c.income }));
  const last7ExpenseBars = last7Cashflow.map((c) => ({ label: c.date.slice(8, 10), value: c.expense }));
  const last7NetBars = last7Cashflow.map((c) => ({ label: c.date.slice(8, 10), value: Math.max(0, c.income - c.expense) }));

  const net30Prev = React.useMemo(() => {
    const from = addDays(todayStr(), -59);
    const to = addDays(todayStr(), -30);
    let net = 0;
    for (const t of transactions) {
      if (t.type === "transfer") continue;
      if (t.date >= from && t.date <= to) net += t.type === "income" ? t.amount : -t.amount;
    }
    return net;
  }, [transactions]);

  const net30DeltaPct = net30Prev !== 0 ? ((net30 - net30Prev) / Math.abs(net30Prev)) * 100 : null;

  const composition = React.useMemo(() => {
    const prefix = startOfMonth(todayStr()).slice(0, 7);
    const byCat = new Map<string, number>();
    let total = 0;
    for (const t of transactions) {
      if (t.type !== "expense" || !t.date.startsWith(prefix)) continue;
      byCat.set(t.category, (byCat.get(t.category) ?? 0) + t.amount);
      total += t.amount;
    }
    const data = Array.from(byCat.entries())
      .map(([category, value]) => ({ name: catLabel(category), value }))
      .sort((a, b) => b.value - a.value);
    return { data, total };
  }, [transactions]);

  // Irisan donut: 6 kategori teratas, sisanya digabung menjadi "Lainnya"
  const compositionSlices = React.useMemo(() => {
    const slices = composition.data.slice(0, 6).map((c) => ({ label: c.name, value: c.value }));
    const rest = composition.data.slice(6).reduce((a, c) => a + c.value, 0);
    if (rest > 0) slices.push({ label: "Lainnya", value: rest });
    return slices;
  }, [composition]);

  const heat = React.useMemo(() => {
    const today = todayStr();
    const curSun = addDays(today, -dayOfWeek(today));
    const byDate = new Map<string, number>();
    for (const t of transactions) {
      if (t.type !== "expense") continue;
      byDate.set(t.date, (byDate.get(t.date) ?? 0) + t.amount);
    }
    const weeks = Array.from({ length: 12 }, (_, i) => {
      const ws = addDays(curSun, -7 * (11 - i));
      return Array.from({ length: 7 }, (_, r) => addDays(ws, r));
    });
    const max = Math.max(0, ...Array.from(byDate.values()));
    return { weeks, byDate, max };
  }, [transactions]);

  const budgetRows = React.useMemo(
    () =>
      budgets
        .map((b) => ({ ...b, pct: b.monthlyLimit > 0 ? (b.spent ?? 0) / b.monthlyLimit : 0 }))
        .sort((a, b) => b.pct - a.pct),
    [budgets]
  );

  // ===== Anggaran Hari Ini — jatah harian dari sisa anggaran/pemasukan =====
  // Dasar jatah: total limit anggaran bulanan; bila belum ada anggaran,
  // pemasukan bulan berjalan. Sisa dibagi hari tersisa (termasuk hari ini)
  // → jatah harian; dikurangi pengeluaran hari ini → sisa belanja hari ini.
  const dailyAllowance = React.useMemo<DailyAllowanceData | null>(() => {
    const today = todayStr();
    const dayNum = Number(today.slice(8, 10));
    const year = Number(today.slice(0, 4));
    const month = Number(today.slice(5, 7));
    const daysInMonth = new Date(year, month, 0).getDate();
    const daysLeft = Math.max(1, daysInMonth - dayNum + 1);
    let spentToday = 0;
    for (const t of transactions) {
      if (t.type === "expense" && t.date === today) spentToday += t.amount;
    }
    spentToday = Math.round(spentToday);
    const basis =
      budgets.length > 0
        ? budgets.reduce((a, b) => a + b.monthlyLimit, 0)
        : monthNow.income > 0
          ? monthNow.income
          : null;
    if (basis === null) return null;
    const sisaBulan = Math.max(0, basis - monthNow.expense);
    const jatah = Math.round(sisaBulan / daysLeft);
    // Aman per kategori anggaran: sisa limit ÷ hari tersisa (2 sisa terbesar)
    const catDaily = budgetRows
      .map((b) => {
        const sisa = b.monthlyLimit - (b.spent ?? 0);
        return { category: b.category, sisa, daily: Math.max(0, sisa) / daysLeft };
      })
      .sort((a, b) => b.daily - a.daily)
      .slice(0, 2);
    const pacePerDay = dayNum > 0 ? monthNow.expense / dayNum : 0;
    return {
      daysLeft,
      jatah,
      spentToday,
      sisaHariIni: jatah - spentToday,
      catDaily,
      pacePerDay,
    };
  }, [transactions, budgets, budgetRows, monthNow]);

  const goalRows = React.useMemo(
    () =>
      goals.map((g) => ({
        ...g,
        pct: g.targetAmount > 0 ? Math.min(1, g.currentAmount / g.targetAmount) : 0,
      })),
    [goals]
  );

  const subscriptions = React.useMemo(
    () =>
      transactions
        .filter((t) => (t.recurring === "monthly" || t.recurring === "weekly") && t.type === "expense")
        .sort((a, b) => (a.date < b.date ? 1 : -1)),
    [transactions]
  );

  // Biaya langganan dinormalisasi ke bulanan (mingguan × 52/12) untuk HBarList
  const subscriptionBars = React.useMemo(
    () =>
      subscriptions
        .map((s) => ({
          label: s.note ?? catLabel(s.category),
          monthly: s.recurring === "weekly" ? (s.amount * 52) / 12 : s.amount,
        }))
        .sort((a, b) => b.monthly - a.monthly)
        .slice(0, 6)
        .map((s) => ({
          label: s.label,
          value: Math.round(s.monthly),
          caption: `${formatRupiah(s.monthly, { compact: true })}/bln`,
        })),
    [subscriptions]
  );

  const subscriptionMonthlyTotal = React.useMemo(
    () => subscriptions.reduce((a, s) => a + (s.recurring === "weekly" ? (s.amount * 52) / 12 : s.amount), 0),
    [subscriptions]
  );

  // Mutasi: filter bulan + tipe + pencarian (debounce), dikelompokkan per hari
  const groups = React.useMemo(() => {
    const prefix = `${viewYear}-${pad2(viewMonthIdx + 1)}`;
    const filtered = transactions.filter((t) => {
      if (!t.date.startsWith(prefix)) return false;
      if (typeFilter !== "all" && t.type !== typeFilter) return false;
      if (search) {
        const hay = `${t.note ?? ""} ${t.category}`.toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    });
    const map = new Map<string, Transaction[]>();
    for (const t of filtered) {
      const arr = map.get(t.date) ?? [];
      arr.push(t);
      map.set(t.date, arr);
    }
    return Array.from(map.entries())
      .sort((a, b) => (a[0] < b[0] ? 1 : -1))
      .map(([date, items]) => ({
        date,
        items,
        expense: items.filter((t) => t.type === "expense").reduce((a, t) => a + t.amount, 0),
        income: items.filter((t) => t.type === "income").reduce((a, t) => a + t.amount, 0),
      }));
  }, [transactions, viewYear, viewMonthIdx, typeFilter, search]);

  // Pengeluaran harian terbesar bulan terlihat — basis skala bar mini di header
  // tiap grup hari pada daftar mutasi (angka −Rp kini didampingi bar visual)
  const maxDayExpense = React.useMemo(() => Math.max(1, ...groups.map((g) => g.expense)), [groups]);

  // Ringkasan bulan terfilter — masuk/keluar/selisih untuk strip ledger mutasi
  const mutasiTotals = React.useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const g of groups) {
      for (const t of g.items) {
        if (t.type === "income") income += t.amount;
        else if (t.type === "expense") expense += t.amount;
      }
    }
    return { income: Math.round(income), expense: Math.round(expense), net: Math.round(income - expense) };
  }, [groups]);

  // ux-guidelines #84: hitungan disclosure — total transaksi terfilter (sama dengan jumlah
  // seluruh item grup) vs jumlah yang tampil (maks 5 per grup hari saat tertutup)
  const txTotal = groups.reduce((a, g) => a + g.items.length, 0);
  const txVisible = showAllTx ? txTotal : groups.reduce((a, g) => a + Math.min(g.items.length, 5), 0);
  const txHidden = txTotal - txVisible;

  // Temuan otomatis
  const insights = React.useMemo(() => {
    type Insight = { icon: React.ElementType; tone: "garden" | "clay"; text: string };
    const out: Insight[] = [];
    const today = todayStr();
    // audit D-M8: turunkan tahun/bulan dari tanggal WIB, bukan zona perangkat
    const y = Number(today.slice(0, 4));
    const m = Number(today.slice(5, 7)) - 1; // 0-based
    const prevDate = new Date(y, m - 1, 1);
    const curPrefix = `${y}-${pad2(m + 1)}`;
    const prevPrefix = `${prevDate.getFullYear()}-${pad2(prevDate.getMonth() + 1)}`;
    const prevLabel = monthName(prevDate.getMonth(), true);

    const curByCat = new Map<string, number>();
    const prevByCat = new Map<string, number>();
    for (const t of transactions) {
      if (t.type !== "expense") continue;
      if (t.date.startsWith(curPrefix))
        curByCat.set(t.category, (curByCat.get(t.category) ?? 0) + t.amount);
      else if (t.date.startsWith(prevPrefix))
        prevByCat.set(t.category, (prevByCat.get(t.category) ?? 0) + t.amount);
    }

    const top = Array.from(curByCat.entries()).sort((a, b) => b[1] - a[1])[0];
    if (top) {
      const [cat, amount] = top;
      const prevAmt = prevByCat.get(cat) ?? 0;
      if (prevAmt > 0) {
        const delta = Math.round(((amount - prevAmt) / prevAmt) * 100);
        out.push({
          icon: delta >= 0 ? TrendingUp : TrendingDown,
          tone: delta >= 0 ? "clay" : "garden",
          text: `${catLabel(cat)} jadi pengeluaran terbesar bulan ini (${formatRupiah(amount, { compact: true })}), ${delta >= 0 ? "naik" : "turun"} ${Math.abs(delta)}% dibanding ${prevLabel}.`,
        });
      } else {
        out.push({
          icon: TrendingUp,
          tone: "clay",
          text: `${catLabel(cat)} jadi pengeluaran terbesar bulan ini (${formatRupiah(amount, { compact: true })}). ${prevLabel} tidak ada catatan untuk kategori ini.`,
        });
      }
    }

    const over = budgetRows.find((b) => b.pct > 1);
    const near = budgetRows.find((b) => b.pct >= 0.75 && b.pct <= 1);
    if (over) {
      out.push({
        icon: AlertTriangle,
        tone: "clay",
        text: `Anggaran ${catLabel(over.category)} melebihi batas: terpakai ${formatRupiah(over.spent ?? 0, { compact: true })} dari ${formatRupiah(over.monthlyLimit, { compact: true })}.`,
      });
    } else if (near) {
      out.push({
        icon: Wallet,
        tone: "clay",
        text: `Anggaran ${catLabel(near.category)} hampir habis: ${Math.round(near.pct * 100)}% terpakai bulan ini.`,
      });
    }

    const sumExpenses = (fromOffset: number, toOffset: number) => {
      const fromD = addDays(today, fromOffset);
      const toD = addDays(today, toOffset);
      let s = 0;
      for (const t of transactions) {
        if (t.type !== "expense") continue;
        if (t.date >= fromD && t.date <= toD) s += t.amount;
      }
      return s;
    };
    const thisWeek = sumExpenses(-6, 0);
    const lastWeek = sumExpenses(-13, -7);
    if (thisWeek > 0 || lastWeek > 0) {
      const avgT = thisWeek / 7;
      const avgL = lastWeek / 7;
      if (avgL > 0) {
        const delta = Math.round(((avgT - avgL) / avgL) * 100);
        out.push({
          icon: delta >= 0 ? TrendingUp : TrendingDown,
          tone: delta >= 0 ? "clay" : "garden",
          text: `Rata-rata pengeluaran harian ${formatRupiah(avgT, { compact: true })} pekan ini, ${delta >= 0 ? "naik" : "turun"} ${Math.abs(delta)}% dari pekan lalu.`,
        });
      } else {
        out.push({
          icon: TrendingDown,
          tone: "garden",
          text: `Rata-rata pengeluaran harian ${formatRupiah(avgT, { compact: true })} pekan ini; pekan lalu belum ada catatan.`,
        });
      }
    }

    return out.slice(0, 3);
  }, [transactions, budgetRows]);

  // ============ Handlers dialog ============

  const submitWallet = () => {
    if (!wName.trim()) {
      setWalletError("Nama dompet wajib diisi");
      return;
    }
    setWalletError(null);
    createWallet.mutate({ name: wName.trim(), type: wType, initialBalance: Number(wInit || 0) });
  };

  const submitBudget = () => {
    if (!editBudget) return;
    const val = Number(bLimit);
    if (!Number.isFinite(val) || val <= 0) {
      setEditBudgetError("Limit harus lebih dari 0");
      return;
    }
    setEditBudgetError(null);
    updateBudget.mutate({ id: editBudget.id, monthlyLimit: val });
  };

  const submitNewBudget = () => {
    if (!bCategory) {
      setNewBudgetError("Pilih kategori anggaran");
      return;
    }
    const val = Number(bNewLimit);
    if (!Number.isFinite(val) || val <= 0) {
      setNewBudgetError("Limit harus lebih dari 0");
      return;
    }
    setNewBudgetError(null);
    createBudget.mutate({ category: bCategory, monthlyLimit: val });
  };

  const submitContribution = () => {
    if (!contribGoal) return;
    const val = Number(gAmount);
    if (!Number.isFinite(val) || val <= 0) {
      setContribError("Nominal harus lebih dari 0");
      return;
    }
    setContribError(null);
    contributeGoal.mutate({ id: contribGoal.id, contribution: val });
  };

  const submitNewGoal = () => {
    if (!gName.trim()) {
      setGoalError("Nama tujuan wajib diisi");
      return;
    }
    const target = Number(gTarget);
    if (!Number.isFinite(target) || target <= 0) {
      setGoalError("Target dana harus lebih dari 0");
      return;
    }
    setGoalError(null);
    createGoal.mutate({
      name: gName.trim(),
      targetAmount: target,
      deadline: gDeadline || null,
      color: "vault",
      icon: "piggy-bank",
    });
  };

  if (allFailed) {
    return (
      <div className="flex flex-col min-h-full">
        <ScreenHeader title="Keuangan" subtitle="Saldo, anggaran & tujuan tabunganmu" tone="vault" />
        <div className="px-4 pt-16">
          <LoadErrorState
            onRetry={retryFailed}
            error={qTx.error ?? qWallets.error ?? qBudgets.error ?? qGoals.error}
            tone="vault"
          />
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex flex-col min-h-full">
        <ScreenHeader title="Keuangan" subtitle="Saldo, anggaran & tujuan tabunganmu" tone="vault" />
        <FinanceSkeleton />
      </div>
    );
  }

  return (
    <div className="flex flex-col min-h-full">
      <ScreenHeader title="Keuangan" subtitle="Saldo, anggaran & tujuan tabunganmu" tone="vault" />

      {/* Banner gagal muat sebagian (query masih punya cache → tetap tampilkan data) */}
      {anyFailed && (
        <div
          role="status"
          className="mx-4 mt-3 flex items-center gap-3 rounded-xl border border-clay/40 bg-clay-soft p-3"
        >
          <AlertTriangle className="h-4 w-4 shrink-0 text-clay" />
          <p className="min-w-0 flex-1 text-xs font-semibold leading-snug text-clay-deep">
            Sebagian data gagal dimuat — angka di bawah mungkin tidak lengkap.
          </p>
          <button
            onClick={retryFailed}
            className="press min-h-[44px] shrink-0 rounded-lg bg-clay px-3 text-xs font-bold text-white"
          >
            Coba Lagi
          </button>
        </div>
      )}

      <div className="flex flex-col gap-4 px-4 pt-3 pb-6">
        {/* ============ Hero Total Saldo ============ */}
        <section className="rise-in relative overflow-hidden rounded-xl bg-vault p-5 text-white shadow-soft">
          {/* flex-wrap: di 320px baris teks+tombol tak muat — tombol turun baris
              agar nominal saldo TIDAK patah angka ("20.553.00/0") dan tetap
              terbaca utuh dalam satu baris (audit teks 2026-12). */}
          <div className="relative flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-wide text-white/95">Total Saldo</p>
              {/* Nilai uang utama — break-words, tidak pernah ellipsis (data hilang).
                  CountUp: saldo berhitung halus saat refetch/mutasi, bukan berkedip. */}
              <p className="mt-1 min-w-0 break-words text-2xl font-bold tabular leading-tight sm:text-3xl">
                <CountUp value={totalBalance} format={(v) => formatRupiah(Math.round(v))} />
              </p>
              <p className="mt-1 text-xs text-white/95">{wallets.length} dompet aktif</p>
            </div>
            <button
              onClick={() => setWalletOpen(true)}
              className="press flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full bg-white/15 px-4 text-xs font-bold text-white"
              aria-label="Tambah dompet"
            >
              <Plus className="h-4 w-4" />
              Dompet
            </button>
          </div>
          {/* Tren saldo bersih 30 hari + perubahan vs periode lalu.
              Garis kuitansi putus-putus di bawah figur — bahasa ledger
              Personal Vault, senada dengan kartu Saldo Beranda. */}
          <div className="relative mt-3 border-t border-dashed border-white/25 pt-3">
            {/* color white — latar hero bg-vault invarian antar tema; dulu
                var(--primary-foreground) membalik jadi hijau-gelap di dark
                sehingga garis tren "+3:1 kotor" di samping teks putih. */}
            <Sparkline data={balanceTrend.series} height={40} color="white" />
            <div className="mt-1.5 flex items-center gap-2">
              {balanceTrend.deltaPct !== null && (
                <DeltaBadge delta={balanceTrend.deltaPct} suffix="%" className="bg-white/15 text-white" />
              )}
              <span className="text-xs text-white/95">Tren saldo bersih 30 hari</span>
            </div>
          </div>
          {/* Proporsi saldo per dompet */}
          {walletRows.length > 1 && (
            <div className="relative mt-4 rounded-full bg-white/90 p-1">
              <StackBar
                segments={walletRows.map((r) => ({ label: r.name, value: r.balance, color: r.color }))}
                height={10}
              />
            </div>
          )}
          {walletRows.length > 0 && (
            <div className="relative mt-3 flex flex-wrap gap-2">
              {walletRows.map((w) => (
                <span
                  key={w.id}
                  className="inline-flex max-w-full items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-1 text-xs font-semibold text-white/95"
                >
                  <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: w.color }} aria-hidden />
                  <span className="break-words leading-snug">{w.name}</span>
                  {walletRows.length > 1 && w.share > 0 && (
                    <span className="font-bold tabular text-white/95">{Math.round(w.share * 100)}%</span>
                  )}
                  <span className="tabular font-bold">{formatRupiah(w.balance, { compact: true })}</span>
                </span>
              ))}
            </div>
          )}
        </section>

        {/* ============ StatTile bulan berjalan + mini bar 7 hari ============ */}
        <div className="grid grid-cols-3 gap-3 rise-in rise-in-1">
          <StatTile
            label="Masuk"
            value={formatRupiah(monthTotals.income, { compact: true })}
            sub="Pemasukan bulan ini"
            icon={<TrendingUp className="h-3.5 w-3.5" />}
            tone="vault"
            valueClassName="text-base sm:text-lg"
            chart={<MiniBars data={last7IncomeBars} height={26} showLabels={false} color={SAGE} highlightIndex={6} />}
          />
          <StatTile
            label="Keluar"
            value={formatRupiah(monthTotals.expense, { compact: true })}
            sub="Pengeluaran bulan ini"
            icon={<TrendingDown className="h-3.5 w-3.5" />}
            tone="vault"
            valueClassName="text-base sm:text-lg"
            chart={<MiniBars data={last7ExpenseBars} height={26} showLabels={false} color={CLAY} highlightIndex={6} />}
          />
          <StatTile
            label="Selisih"
            value={formatRupiah(monthTotals.net, { compact: true })}
            sub="Masuk − Keluar"
            icon={<Scale className="h-3.5 w-3.5" />}
            tone="vault"
            valueClassName="text-base sm:text-lg"
            chart={<MiniBars data={last7NetBars} height={26} showLabels={false} color={SAGE_DEEP} highlightIndex={6} />}
          />
        </div>
        <p className="-mt-2 px-1 text-xs text-muted-foreground rise-in rise-in-1">
          Batang mini: 7 hari terakhir · <span className="text-garden-deep">masuk</span> /{" "}
          <span className="text-clay">keluar</span> /{" "}
          <span className="text-foreground">selisih</span>
        </p>

        {/* ============ Anggaran Hari Ini — jatah harian + rekomendasi ============ */}
        <DailyAllowanceCard data={dailyAllowance} onMakeBudget={() => setNewBudgetOpen(true)} />

        {/* ============ Mutasi transaksi ============ */}
        {/* audit P3 ("transaksi terbaru ke bagian lebih atas"): sebelumnya
            kartu ini ke-11 dari 12 — pengguna mencatat lalu harus menggulir
            melewati 6 kartu grafik untuk memastikan catatannya masuk. Kini
            langsung setelah ringkasan saldo & tile bulan berjalan. */}
        <SectionCard
          title="Mutasi Transaksi"
          icon={<List className="h-4 w-4 text-vault-deep" />}
          tone="vault"
          className="rise-in"
          action={<Pill tone="vault">{formatNumber(txTotal)} transaksi</Pill>}
        >
          {/* Navigasi bulan */}
          <div className="mb-3 flex items-center gap-2">
            <button
              onClick={() => shiftMonth(-1)}
              className="press flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-secondary"
              aria-label="Bulan sebelumnya"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <div className="min-w-0 flex-1 text-center text-sm font-bold">
              {monthName(viewMonthIdx)} {viewYear}
            </div>
            <button
              onClick={() => shiftMonth(1)}
              className="press flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-secondary"
              aria-label="Bulan berikutnya"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>

          {/* Filter tipe */}
          <div className="relative mb-3">
            <div className="no-scrollbar flex gap-2 overflow-x-auto">
              {(
                [
                  { key: "all", label: "Semua" },
                  { key: "income", label: "Masuk" },
                  { key: "expense", label: "Keluar" },
                  { key: "transfer", label: "Transfer" },
                ] as const
              ).map((f) => (
                <button
                  key={f.key}
                  onClick={() => setFinanceView({ typeFilter: f.key })}
                  className={cn(
                    "press min-h-[44px] shrink-0 rounded-full px-4 text-xs font-bold",
                    typeFilter === f.key ? "bg-vault text-white" : "bg-secondary text-muted-foreground"
                  )}
                >
                  {f.label}
                </button>
              ))}
            </div>
            {/* Afirmasi geser: gradasi tepi kanan menandakan chip bisa digeser horizontal */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 right-0 w-8 bg-gradient-to-l from-card to-transparent"
            />
          </div>

          {/* Pencarian */}
          <div className="relative mb-3">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={searchInput}
              onChange={(e) => setFinanceView({ search: e.target.value })}
              placeholder="Cari catatan atau kategori..."
              className="min-h-[44px] rounded-xl pl-10"
              aria-label="Cari transaksi"
            />
          </div>

          {/* Ringkasan bulan terfilter — masuk/keluar/selisih dalam strip ledger
              (tint tanpa border, aturan flatten §4c.1) */}
          <div
            className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl bg-secondary/50 px-3 py-2.5"
            role="group"
            aria-label="Ringkasan mutasi bulan terpilih"
          >
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">Masuk</p>
              <p className="mt-0.5 break-words text-sm font-bold tabular text-garden">
                +{formatRupiah(mutasiTotals.income, { compact: true })}
              </p>
            </div>
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">Keluar</p>
              <p className="mt-0.5 break-words text-sm font-bold tabular text-clay">
                −{formatRupiah(mutasiTotals.expense, { compact: true })}
              </p>
            </div>
            <div className="ml-auto min-w-0 text-right">
              <p className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">Selisih</p>
              <p
                className={cn(
                  "mt-0.5 break-words text-sm font-bold tabular",
                  mutasiTotals.net >= 0 ? "text-foreground" : "text-clay"
                )}
              >
                {mutasiTotals.net >= 0 ? "+" : "−"}
                {formatRupiah(Math.abs(mutasiTotals.net), { compact: true })}
              </p>
            </div>
          </div>

          {/* Daftar per hari */}
          {groups.length === 0 ? (
            <EmptyState
              icon={<List className="h-6 w-6" />}
              illustration={<IlloLedgerBook className="mx-auto" />}
              title="Belum ada mutasi"
              description="Coba ubah bulan, filter, atau kata kunci pencarian."
            />
          ) : (
            <div id="mutasi-list" className="max-h-[520px] overflow-y-auto scroll-thin overscroll-contain rounded-xl">
              {/* Anchored-recipes #9/#19 (glide reflow): grup & baris meluncur ke
                  slotnya — hapus transaksi terakhir: baris meluncur tertutup,
                  grup runtuh, dan seluruh baris di bawahnya naik mulus via
                  framer layout (satu kurva --ease-ui, tanpa overshoot).
                  AnimatePresence initial={false}: mount pertama tanpa animasi
                  ganda dengan entrance layar (.rise-in per-section). */}
              <AnimatePresence initial={false}>
                {groups.map((g) => (
                // content-visibility #26 dilepas dari wrapper grup: pengukuran
                // tinggi layout-glide butuh box akurat (contain-intrinsic-size
                // memberi estimasi 360px yang membuat animasi kolom melompat);
                // daftar sudah terbatas max-h-520px, kompromi performa wajar.
                <motion.div
                  key={g.date}
                  layout
                  exit={{ opacity: 0, height: 0, overflow: "hidden" }}
                  transition={{ duration: 0.25, ease: [0.2, 0.8, 0.2, 1] }}
                >
                  <div className="sticky top-0 z-10 bg-card/95 px-1 py-2 backdrop-blur-sm">
                    <div className="flex items-center gap-2.5">
                      {/* Badge tanggal — chip kalender harian, data nyata dari g.date */}
                      <span
                        aria-hidden="true"
                        className="flex h-10 w-10 shrink-0 flex-col items-center justify-center rounded-lg bg-vault-soft text-vault-deep"
                      >
                        <span className="text-[9px] font-bold uppercase leading-none tracking-wide">
                          {DAY_SHORT[dayOfWeek(g.date)]}
                        </span>
                        <span className="mt-0.5 text-sm font-bold leading-none tabular">
                          {Number(g.date.slice(8, 10))}
                        </span>
                      </span>
                      <span className="min-w-0 flex-1 break-words leading-snug text-xs font-bold">
                        {dayName(g.date)}, {formatDayMonth(g.date)}
                      </span>
                      {g.income > 0 && (
                        <span className="shrink-0 text-xs font-bold tabular text-garden">
                          +{formatRupiah(g.income, { compact: true })}
                        </span>
                      )}
                      {g.expense > 0 && (
                        <span className="shrink-0 text-xs font-bold tabular text-clay">
                          −{formatRupiah(g.expense, { compact: true })}
                        </span>
                      )}
                    </div>
                    {g.expense > 0 && (
                      <MetricBar
                        value={g.expense}
                        max={maxDayExpense}
                        height={3}
                        className="mt-1.5"
                        color={CLAY}
                        label={`Pengeluaran ${dayName(g.date)}`}
                      />
                    )}
                  </div>
                  <div className="divide-y divide-border/50">
                    {/* Baris di-memo: mengetik di pencarian tidak me-render ulang seluruh daftar */}
                    {/* ux-guidelines #84: saat tertutup, maksimal 5 baris per grup hari */}
                    {/* recipe #19: baris tingginya meluncur tertutup saat
                        dihapus — overflow:hidden hanya dipasang saat exit agar
                        ring fokus tombol tidak terpotong saat istirahat. */}
                    <AnimatePresence initial={false}>
                      {(showAllTx ? g.items : g.items.slice(0, 5)).map((t) => (
                        <motion.div
                          key={t.id}
                          layout
                          initial={{ opacity: 0, y: -8 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, height: 0, overflow: "hidden" }}
                          transition={{ duration: 0.22, ease: [0.2, 0.8, 0.2, 1] }}
                        >
                          <TxRow t={t} deletePending={deleteTx.isPending} onDelete={onDeleteTx} onEdit={onEditTx} />
                        </motion.div>
                      ))}
                    </AnimatePresence>
                  </div>
                </motion.div>
              ))}
              </AnimatePresence>
              {/* ux-guidelines #84: disclosure "Lihat semua" di bawah grup terakhir (aria-controls → mutasi-list) */}
              {(txHidden > 0 || showAllTx) && (
                <ShowAllToggle
                  total={txTotal}
                  visibleCount={txVisible}
                  expanded={showAllTx}
                  onToggle={() => setShowAllTx((v) => !v)}
                  controlsId="mutasi-list"
                />
              )}
            </div>
          )}
        </SectionCard>

        {/* ============ Jaga Catatan — Hari Bolong ============ */}
        <HariBolongCard
          misses={qMisses.data}
          isLoading={qMisses.isLoading}
          isError={qMisses.isError}
          onRetry={() => qMisses.refetch()}
          onBackfill={(date) => openTransactionSheet({ date, note: "" })}
          onReconcile={() => setReconOpen(true)}
        />

        {/* ============ Arus kas 30 hari ============ */}
        <SectionCard
          title="Arus Kas 30 Hari"
          icon={<TrendingUp className="h-4 w-4 text-vault-deep" />}
          tone="vault"
          className="rise-in rise-in-2"
        >
          <MiniBars
            data={cashflow.map((c) => ({
              label: String(Number(c.date.slice(8, 10))),
              value: c.income,
              alt: c.expense,
            }))}
            height={92}
            color={SAGE}
            altColor={CLAY}
            showAlt
            labelEvery={6}
            highlightIndex={cashflow.length - 1}
          />
          <div className="mt-2 flex items-center justify-center gap-4 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-4 rounded-full" style={{ background: SAGE }} /> Masuk
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-4 rounded-full" style={{ background: CLAY }} /> Keluar
            </span>
          </div>
          <div className="mt-1.5 flex items-center justify-between text-xs text-muted-foreground">
            <span>Arus kas bersih 30 hari</span>
            <span className="inline-flex items-center gap-1.5">
              <span className="font-bold tabular text-foreground">{formatRupiah(net30)}</span>
              {net30DeltaPct !== null && <DeltaBadge delta={net30DeltaPct} suffix="%" />}
            </span>
          </div>
          {/* Expressive Field Notes: potongan kuitansi sebagai penutup kartu
              arus kas — kontekstual (ledger pribadi), dekoratif, tanpa angka
              sehingga tidak menyaingi MiniBars & net30. */}
          <div className="mt-2 flex justify-end" aria-hidden="true">
            <ReceiptDoodle className="h-12 w-[66px]" />
          </div>
        </SectionCard>

        {/* ============ Komposisi pengeluaran ============ */}
        <SectionCard
          title="Komposisi Pengeluaran"
          icon={<PieChartIcon className="h-4 w-4 text-vault-deep" />}
          tone="vault"
          className="rise-in rise-in-3"
        >
          {composition.data.length === 0 ? (
            <EmptyState
              icon={<PieChartIcon className="h-6 w-6" />}
              illustration={<IlloDonutChart className="mx-auto" />}
              title="Belum ada pengeluaran bulan ini"
              description="Catat transaksi keluar untuk melihat komposisi per kategori."
              action={
                <button
                  type="button"
                  onClick={() => openQuickAction("transaction")}
                  className="press bg-vault-deep text-white text-sm font-bold rounded-xl px-4 py-2.5 min-h-[44px] inline-flex items-center justify-center"
                >
                  Catat Transaksi
                </button>
              }
            />
          ) : (
            <>
              <div className="flex justify-center">
                <Donut
                  slices={compositionSlices.map((s, i) => ({
                    ...s,
                    color: seriesColor(i),
                  }))}
                  size={132}
                  thickness={16}
                  center={
                    <>
                      <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                        Total keluar
                      </span>
                      <span className="text-sm font-bold tabular leading-tight">
                        {formatRupiah(composition.total, { compact: true })}
                      </span>
                    </>
                  }
                />
              </div>
              <div className="mt-3 space-y-1.5">
                {compositionSlices.map((s, i) => {
                  const pct = composition.total > 0 ? (s.value / composition.total) * 100 : 0;
                  return (
                    <div key={s.label} className="flex items-center gap-2 text-xs">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: seriesColor(i) }}
                        aria-hidden
                      />
                      <span className="min-w-0 flex-1 break-words leading-snug font-semibold">{s.label}</span>
                      <span className="tabular text-muted-foreground">{formatRupiah(s.value, { compact: true })}</span>
                      <span className="w-10 text-right tabular font-bold text-vault-deep">{Math.round(pct)}%</span>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </SectionCard>

        {/* ============ Peta panas pengeluaran 12 pekan ============ */}
        <SectionCard
          title="Peta Panas Pengeluaran"
          icon={<CalendarDays className="h-4 w-4 text-vault-deep" />}
          tone="vault"
          className="rise-in rise-in-4"
        >
          <div className="grid gap-1" style={{ gridTemplateColumns: "auto repeat(12, minmax(0, 1fr))" }}>
            {DAY_SHORT.map((label, row) => (
              <React.Fragment key={label}>
                <div className="flex items-center pr-1 text-xs font-semibold text-muted-foreground">{label}</div>
                {heat.weeks.map((week, wi) => {
                  const date = week[row];
                  const amount = heat.byDate.get(date) ?? 0;
                  const ratio = heat.max > 0 && amount > 0 ? amount / heat.max : 0;
                  const level = amount === 0 ? 0 : ratio < 0.25 ? 1 : ratio < 0.5 ? 2 : ratio < 0.75 ? 3 : 4;
                  const opacity = [0, 0.25, 0.45, 0.7, 1][level];
                  return (
                    <div
                      key={wi}
                      title={`${dayName(date, true)}, ${formatDayMonth(date)}: ${amount > 0 ? formatRupiah(amount) : "tidak ada pengeluaran"}`}
                      className={cn("h-3.5 w-full rounded-[4px]", level === 0 && "bg-secondary")}
                      style={level > 0 ? { backgroundColor: "var(--primary)", opacity } : undefined}
                      role="img"
                      aria-label={
                        amount > 0
                          ? `${formatDayMonth(date)}, ${formatRupiah(amount)}`
                          : `${formatDayMonth(date)}, tidak ada pengeluaran`
                      }
                    />
                  );
                })}
              </React.Fragment>
            ))}
          </div>
          <div className="mt-2.5 flex items-center justify-between text-xs text-muted-foreground">
            <span>12 pekan terakhir</span>
            <span className="inline-flex items-center gap-1">
              Sedikit
              {[0, 0.25, 0.45, 0.7, 1].map((op, i) => (
                <span
                  key={i}
                  className="h-2.5 w-2.5 rounded-[3px] bg-secondary"
                  style={i > 0 ? { backgroundColor: "var(--primary)", opacity: op } : undefined}
                />
              ))}
              Banyak
            </span>
          </div>
        </SectionCard>

        {/* ============ Tren bulanan 6 bulan (deep dive) ============ */}
        <SectionCard
          title="Tren Bulanan 6 Bulan"
          icon={<ChartLine className="h-4 w-4 text-vault-deep" />}
          tone="vault"
          className="rise-in"
        >
          {!hasMonthlyData ? (
            <p className="text-xs text-muted-foreground">
              Belum ada transaksi 6 bulan terakhir. Catat satu transaksi — pemasukan, pengeluaran, dan selisihnya akan tergambar di sini.
            </p>
          ) : (
            <div className="space-y-4">
              <MiniBars
                data={monthlyTrend.map((m) => ({ label: m.label, value: m.income, alt: m.expense }))}
                height={96}
                showAlt
                label="Pemasukan"
                altLabel="Pengeluaran"
                color={SAGE}
                altColor={CLAY}
                highlightIndex={monthlyTrend.length - 1}
              />
              <div>
                <p className="text-xs font-bold mb-1">Selisih bulanan (pemasukan − pengeluaran)</p>
                <TrendLine
                  data={monthlyTrend.map((m) => ({ label: m.label, value: m.net }))}
                  height={104}
                  color={SAGE_DEEP}
                  formatValue={(v) => formatRupiah(v, { compact: true })}
                />
              </div>
              <p className="text-xs text-muted-foreground tabular">
                Bulan ini selisih <span className={cn("font-bold", monthNow.net >= 0 ? "text-garden-deep" : "text-clay-deep")}>{formatRupiah(monthNow.net)}</span>
                {expenseDelta !== null && (
                  <>
                    {" "}· pengeluaran {expenseDelta === 0 ? "sama" : expenseDelta > 0 ? `naik ${expenseDelta}%` : `turun ${Math.abs(expenseDelta)}%`} dari bulan lalu
                  </>
                )}
              </p>

              <div id="finance-monthly-detail" className={showAllMonthly ? "space-y-1.5" : "hidden"}>
                {monthlyTrend.map((m) => (
                  <div key={m.month} className="flex items-center gap-2 rounded-lg bg-secondary/50 px-3 py-2 text-xs">
                    {/* Audit teks 2026-12: daftar rincian memakai nama bulan PENUH
                        (label sumbu chart tetap pendek — dua peran berbeda) dan
                        nominal masuk/keluar membungkus, tidak pernah ellipsis;
                        tanda positif/negatif selalu di kanan. */}
                    <span className="shrink-0 font-bold">{m.labelLong}</span>
                    <span className="min-w-0 flex-1 break-words leading-snug text-muted-foreground tabular">
                      masuk {formatRupiah(m.income, { compact: true })} · keluar {formatRupiah(m.expense, { compact: true })}
                    </span>
                    <span className={cn("shrink-0 font-bold tabular", m.net >= 0 ? "text-garden-deep" : "text-clay-deep")}>
                      {m.net >= 0 ? "+" : ""}
                      {formatRupiah(m.net, { compact: true })}
                    </span>
                  </div>
                ))}
              </div>
              <ShowAllToggle
                total={monthlyTrend.length}
                visibleCount={showAllMonthly ? monthlyTrend.length : 0}
                expanded={showAllMonthly}
                onToggle={() => setShowAllMonthly((v) => !v)}
                controlsId="finance-monthly-detail"
                labelAll="Lihat rincian per bulan"
                labelLess="Tutup rincian"
              />
            </div>
          )}
        </SectionCard>

        {/* ============ Anggaran bulanan ============ */}
        <SectionCard
          title="Anggaran Bulanan"
          icon={<Wallet className="h-4 w-4 text-vault-deep" />}
          tone="vault"
          action={
            <button
              onClick={() => setNewBudgetOpen(true)}
              className="press flex min-h-[44px] items-center gap-1 rounded-xl bg-vault-soft px-3 text-xs font-bold text-vault-deep"
            >
              <Plus className="h-3.5 w-3.5" />
              Anggaran
            </button>
          }
          className="rise-in"
        >
          {budgetRows.length === 0 ? (
            <EmptyState
              icon={<Wallet className="h-6 w-6" />}
              illustration={<IlloEnvelopeBudget className="mx-auto" />}
              title="Belum ada anggaran"
              description="Buat anggaran per kategori untuk menjaga pengeluaran."
              action={
                <Button
                  onClick={() => setNewBudgetOpen(true)}
                  className="min-h-[44px] rounded-xl bg-vault text-white hover:bg-vault-deep"
                >
                  Buat Anggaran
                </Button>
              }
            />
          ) : (
            <div className="max-h-[420px] space-y-4 overflow-y-auto scroll-thin overscroll-contain">
              {budgetRows.map((b) => {
                const Icon = CATEGORY_ICON[b.category] ?? CircleDollarSign;
                const sisa = b.monthlyLimit - (b.spent ?? 0);
                return (
                  <div key={b.id} className="space-y-1.5">
                    <div className="flex items-center gap-2">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-vault-soft text-vault-deep">
                        <Icon className="h-3.5 w-3.5" />
                      </span>
                      <span className="min-w-0 flex-1 break-words leading-snug text-sm font-bold">{catLabel(b.category)}</span>
                      {b.pct > 1 && <Pill tone="clay">Melebihi batas</Pill>}
                      {b.pct >= 0.75 && b.pct <= 1 && <Pill tone="clay">Hampir habis</Pill>}
                      <button
                        onClick={() => {
                          setEditBudget(b);
                          setBLimit(String(Math.round(b.monthlyLimit)));
                        }}
                        className="press flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-secondary"
                        aria-label={`Ubah limit anggaran ${b.category}`}
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <AlertDialog
                        open={confirmBudgetId === b.id}
                        onOpenChange={(o) => setConfirmBudgetId(o ? b.id : null)}
                      >
                        <AlertDialogTrigger asChild>
                          <button
                            className="press flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-clay-soft hover:text-clay-deep"
                            aria-label={`Hapus anggaran ${b.category}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Hapus anggaran ini?</AlertDialogTitle>
                            <AlertDialogDescription className="break-words">
                              Anggaran {catLabel(b.category)} dengan limit {formatRupiah(b.monthlyLimit)} akan dihapus
                              permanen.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel className="min-h-[44px] rounded-xl">Batal</AlertDialogCancel>
                            <AlertDialogAction
                              onClick={() => deleteBudget.mutate(b.id)}
                              disabled={deleteBudget.isPending}
                              className="min-h-[44px] rounded-xl bg-destructive text-white hover:bg-destructive/90"
                            >
                              {deleteBudget.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                              {deleteBudget.isPending ? "Menghapus…" : "Hapus"}
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    </div>
                    <div className="pl-9">
                      <div className="mb-1 flex items-baseline justify-between gap-2 text-xs tabular text-muted-foreground">
                        <span className="min-w-0 break-words leading-snug">
                          {formatRupiah(b.spent ?? 0)} <span>/ {formatRupiah(b.monthlyLimit)}</span>
                        </span>
                        <span className={cn("shrink-0 font-bold", sisa < 0 ? "text-clay" : "text-primary")}>
                          Sisa {formatRupiah(sisa, { compact: true })}
                        </span>
                      </div>
                      <MetricBar
                        value={b.spent ?? 0}
                        max={b.monthlyLimit}
                        height={8}
                        color={SAGE}
                        overColor={CLAY}
                        label={`Anggaran ${catLabel(b.category)}`}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </SectionCard>

        {/* ============ Tujuan tabungan ============ */}
        <SectionCard
          title="Tujuan Tabungan"
          icon={<PiggyBank className="h-4 w-4 text-vault-deep" />}
          tone="vault"
          action={
            <button
              onClick={() => setNewGoalOpen(true)}
              className="press flex min-h-[44px] items-center gap-1 rounded-xl bg-vault-soft px-3 text-xs font-bold text-vault-deep"
            >
              <Plus className="h-3.5 w-3.5" />
              Tujuan Baru
            </button>
          }
          className="rise-in"
        >
          {goalRows.length === 0 ? (
            <EmptyState
              icon={<PiggyBank className="h-6 w-6" />}
              illustration={<IlloSavingsJar className="mx-auto" />}
              title="Belum ada tujuan tabungan"
              description="Buat tujuan seperti dana darurat atau liburan untuk mulai menabung."
              action={
                <Button
                  onClick={() => setNewGoalOpen(true)}
                  className="min-h-[44px] rounded-xl bg-vault text-white hover:bg-vault-deep"
                >
                  Tujuan Baru
                </Button>
              }
            />
          ) : (
            <div className="max-h-[480px] space-y-3 overflow-y-auto scroll-thin overscroll-contain">
              {goalRows.map((g) => {
                const Icon = GOAL_ICON[g.icon] ?? CircleDollarSign;
                const colorVar = GOAL_COLOR_VAR[g.color] ?? "var(--vault)";
                return (
                  <div
                    key={g.id}
                    className="flex items-center gap-3 rounded-xl bg-secondary/40 p-3"
                  >
                    <RingStat
                      progress={g.pct}
                      size={60}
                      stroke={7}
                      color={colorVar}
                      caption={g.name}
                      value={
                        <span className="text-xs font-bold tabular text-vault-deep">{Math.round(g.pct * 100)}%</span>
                      }
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <Icon className="h-3.5 w-3.5 shrink-0 text-vault-deep" />
                        <span className="break-words leading-snug text-sm font-bold">{g.name}</span>
                      </div>
                      <div className="mt-0.5 break-words leading-snug text-xs tabular text-muted-foreground">
                        {formatRupiah(g.currentAmount)} <span>/ {formatRupiah(g.targetAmount)}</span>
                      </div>
                      {g.deadline && (
                        <div className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
                          <CalendarDays className="h-3 w-3" />
                          Target {formatDayMonth(g.deadline)}
                        </div>
                      )}
                    </div>
                    <button
                      onClick={() => {
                        setContribGoal(g);
                        setGAmount("");
                      }}
                      className="press flex min-h-[44px] shrink-0 items-center gap-1 rounded-xl bg-vault-soft px-3 text-xs font-bold text-vault-deep"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Tambah Dana
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </SectionCard>

        {/* ============ Langganan ============ */}
        <SectionCard
          title="Langganan"
          icon={<Repeat className="h-4 w-4 text-vault-deep" />}
          tone="vault"
          className="rise-in"
        >
          {subscriptions.length === 0 ? (
            <EmptyState
              icon={<Repeat className="h-6 w-6" />}
              illustration={<IlloSubscriptionLoop className="mx-auto" />}
              title="Belum ada langganan"
              description="Transaksi berulang mingguan atau bulanan akan tampil di sini."
              action={
                <button
                  type="button"
                  onClick={() => openQuickAction("transaction")}
                  className="press bg-vault-deep text-white text-sm font-bold rounded-xl px-4 py-2.5 min-h-[44px] inline-flex items-center justify-center"
                >
                  Catat Transaksi
                </button>
              }
            />
          ) : (
            <div className="space-y-3">
              <div className="flex items-baseline justify-between text-xs">
                <span className="text-muted-foreground">Total biaya bulanan</span>
                <span className="font-bold tabular text-clay">{formatRupiah(subscriptionMonthlyTotal)}</span>
              </div>
              <HBarList items={subscriptionBars} color={CLAY} height={8} />
              <div className="max-h-[280px] space-y-2 overflow-y-auto scroll-thin overscroll-contain">
                {subscriptions.map((s) => (
                  <div
                    key={s.id}
                    className="flex items-center gap-3 rounded-xl bg-secondary/40 px-3 py-2.5"
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-vault-soft text-vault-deep">
                      <Repeat className="h-4 w-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="break-words leading-snug text-sm font-bold">{s.note ?? catLabel(s.category)}</div>
                      <div className="text-xs tabular text-muted-foreground">{formatDayMonth(s.date)}</div>
                    </div>
                    <Pill tone={s.recurring === "monthly" ? "vault" : "gold"}>
                      {s.recurring === "monthly" ? "Bulanan" : "Mingguan"}
                    </Pill>
                    <span className="shrink-0 text-sm font-bold tabular text-clay">
                      −{formatRupiah(s.amount, { compact: true })}
                    </span>
                    <span className="sr-only">pengeluaran berulang</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </SectionCard>

        {/* ============ Temuan ============ */}
        <SectionCard
          title="Temuan"
          icon={<Lightbulb className="h-4 w-4 text-gold" />}
          tone="gold"
          className="rise-in"
        >
          {insights.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              Belum ada temuan — catat transaksi untuk melihat analisis otomatis.
            </p>
          ) : (
            <div className="space-y-2.5">
              {insights.map((ins) => {
                const Icon = ins.icon;
                // Kunci konten stabil (teks temuan unik), bukan indeks posisi
                return (
                  <div
                    key={ins.text.slice(0, 48)}
                    className={cn(
                      "flex items-start gap-2.5 rounded-xl p-3",
                      ins.tone === "garden" ? "bg-garden-soft" : "bg-clay-soft"
                    )}
                  >
                    <Icon
                      className={cn("mt-0.5 h-4 w-4 shrink-0", ins.tone === "garden" ? "text-garden-deep" : "text-clay")}
                    />
                    <p className="min-w-0 break-words text-sm leading-relaxed text-foreground/90">{ins.text}</p>
                  </div>
                );
              })}
            </div>
          )}
        </SectionCard>
      </div>

      {/* ============ Drawer: Dompet Baru ============ */}
      <Drawer open={walletOpen} onOpenChange={(o) => !o && setWalletOpen(false)}>
        <DrawerContent className="flex flex-col h-auto max-h-[85svh] rounded-t-2xl">
          <DrawerHeader className="px-4 text-left">
            <DrawerTitle>Dompet Baru</DrawerTitle>
            <DrawerDescription>Tambahkan sumber dana untuk mencatat transaksi.</DrawerDescription>
          </DrawerHeader>
          <div className="flex flex-1 min-h-0 flex-col">
            <div className="flex-1 min-h-0 space-y-3 overflow-y-auto scroll-thin overscroll-contain px-4 pb-4">
              <div className="space-y-1.5">
                <Label htmlFor="wallet-name">Nama dompet</Label>
                <Input
                  id="wallet-name"
                  value={wName}
                  onChange={(e) => setWName(e.target.value)}
                  placeholder="cth. Mandiri, OVO, Dompet Kantor"
                  className="min-h-[44px]"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="wallet-type">Tipe</Label>
                <Select value={wType} onValueChange={setWType}>
                  <SelectTrigger id="wallet-type" className="w-full min-h-[44px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="bank">Bank</SelectItem>
                    <SelectItem value="ewallet">E-Wallet</SelectItem>
                    <SelectItem value="cash">Tunai</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <NumberField
                id="wallet-init"
                label="Saldo awal"
                value={wInit}
                onChange={setWInit}
                placeholder="0"
                prefix
              />
            </div>
            <DrawerActions
              onCancel={() => setWalletOpen(false)}
              onConfirm={submitWallet}
              confirmLabel="Tambah"
              pending={createWallet.isPending}
              saved={walletSave.saved}
              error={walletError}
            />
          </div>
        </DrawerContent>
      </Drawer>

      {/* ============ Drawer: Rekonsiliasi Kas (Jaga Catatan) ============ */}
      <Drawer open={reconOpen} onOpenChange={(o) => !o && setReconOpen(false)}>
        <DrawerContent className="flex flex-col h-auto max-h-[85svh] rounded-t-2xl">
          <DrawerHeader className="px-4 text-left">
            <DrawerTitle>Rekonsiliasi Kas</DrawerTitle>
            <DrawerDescription>
              Saldo dompet melenceng dari uang asli — biasanya bekas hari bolong?
              Hitung kas yang benar-benar ada, selisihnya ditutup satu transaksi
              penyesuaian.
            </DrawerDescription>
          </DrawerHeader>
          <div className="flex flex-1 min-h-0 flex-col">
            <div className="flex-1 min-h-0 space-y-3 overflow-y-auto scroll-thin overscroll-contain px-4 pb-4">
              <div className="space-y-1.5">
                <Label htmlFor="recon-wallet">Dompet</Label>
                <Select value={reconWalletId} onValueChange={setReconWalletId}>
                  <SelectTrigger id="recon-wallet" className="w-full min-h-[44px]">
                    <SelectValue placeholder="Pilih dompet" />
                  </SelectTrigger>
                  <SelectContent>
                    {reconWallets.map((w) => (
                      <SelectItem key={w.id} value={w.id} className="break-words">
                        {w.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              {(() => {
                const sel = reconWallets.find((w) => w.id === reconWalletId);
                return sel ? (
                  <p className="text-xs text-muted-foreground tabular">
                    Catatan saat ini: <span className="font-bold text-foreground">{formatRupiah(sel.balance ?? sel.initialBalance)}</span>
                  </p>
                ) : null;
              })()}
              <NumberField
                id="recon-actual"
                label="Saldo kas asli (hitung manual)"
                value={reconActual}
                onChange={setReconActual}
                placeholder="0"
                prefix
              />
              <div className="flex gap-2 rounded-xl bg-vault-soft p-3">
                <Info className="h-4 w-4 shrink-0 text-vault-deep mt-0.5" />
                <p className="text-xs leading-relaxed text-vault-deep">
                  Selisih ditulis otomatis sebagai transaksi{" "}
                  <span className="font-bold">Penyesuaian</span> bertanggal hari ini.
                  Riwayat transaksi lain tidak berubah.
                </p>
              </div>
            </div>
            <DrawerActions
              onCancel={() => setReconOpen(false)}
              onConfirm={submitRecon}
              confirmLabel="Rekonsiliasi"
              pending={reconcileWallet.isPending}
              saved={reconSave.saved}
              error={reconError}
            />
          </div>
        </DrawerContent>
      </Drawer>

      {/* ============ Drawer: Edit Limit Anggaran ============ */}
      <Drawer open={!!editBudget} onOpenChange={(o) => !o && setEditBudget(null)}>
        <DrawerContent className="flex flex-col h-auto max-h-[85svh] rounded-t-2xl">
          <DrawerHeader className="px-4 text-left">
            <DrawerTitle className="break-words">Limit {editBudget ? catLabel(editBudget.category) : ""}</DrawerTitle>
            <DrawerDescription>Atur batas pengeluaran bulanan untuk kategori ini.</DrawerDescription>
          </DrawerHeader>
          <div className="flex flex-1 min-h-0 flex-col">
            <div className="flex-1 min-h-0 overflow-y-auto scroll-thin overscroll-contain px-4 pb-4">
              <NumberField id="budget-limit" label="Limit bulanan" value={bLimit} onChange={setBLimit} prefix placeholder="0" />
            </div>
            <DrawerActions
              onCancel={() => setEditBudget(null)}
              onConfirm={submitBudget}
              confirmLabel="Simpan"
              pending={updateBudget.isPending}
              saved={editBudgetSave.saved}
              error={editBudgetError}
            />
          </div>
        </DrawerContent>
      </Drawer>

      {/* ============ Drawer: Anggaran Baru ============ */}
      <Drawer open={newBudgetOpen} onOpenChange={(o) => !o && setNewBudgetOpen(false)}>
        <DrawerContent className="flex flex-col h-auto max-h-[85svh] rounded-t-2xl">
          <DrawerHeader className="px-4 text-left">
            <DrawerTitle>Anggaran Baru</DrawerTitle>
            <DrawerDescription>Pilih kategori pengeluaran lalu tentukan batas belanjanya tiap bulan.</DrawerDescription>
          </DrawerHeader>
          <div className="flex flex-1 min-h-0 flex-col">
            <div className="flex-1 min-h-0 space-y-3 overflow-y-auto scroll-thin overscroll-contain px-4 pb-4">
              <div className="space-y-1.5">
                <Label htmlFor="budget-category">Kategori</Label>
                <Select value={bCategory} onValueChange={setBCategory}>
                  <SelectTrigger id="budget-category" className="w-full min-h-[44px]">
                    <SelectValue
                      placeholder={
                        qCats.isLoading
                          ? "Memuat kategori…"
                          : budgetCategoryOptions.length === 0
                            ? "Belum ada kategori pengeluaran"
                            : "Pilih kategori"
                      }
                    />
                  </SelectTrigger>
                  <SelectContent className="max-h-72">
                    {budgetCategoryOptions.length === 0 ? (
                      <div className="px-3 py-2 text-xs text-muted-foreground">
                        {qCats.isError
                          ? "Kategori gagal dimuat. Coba buka ulang drawer ini."
                          : "Belum ada kategori pengeluaran. Buat dulu lewat Catat Transaksi."}
                      </div>
                    ) : (
                      budgetCategoryOptions.map((c) => (
                        <SelectItem key={c} value={c} className="break-words">
                          {catLabel(c)}
                        </SelectItem>
                      ))
                    )}
                  </SelectContent>
                </Select>
                {bCategory &&
                  budgets.some((b) => b.category.trim().toLowerCase() === bCategory.trim().toLowerCase()) && (
                    <p className="text-xs text-muted-foreground">
                      Kategori ini sudah punya anggaran — menyimpan akan memperbarui limitnya.
                    </p>
                  )}
              </div>
              <NumberField
                id="budget-new-limit"
                label="Limit bulanan"
                value={bNewLimit}
                onChange={setBNewLimit}
                prefix
                placeholder="0"
              />
            </div>
            <DrawerActions
              onCancel={() => setNewBudgetOpen(false)}
              onConfirm={submitNewBudget}
              confirmLabel="Simpan"
              pending={createBudget.isPending}
              saved={newBudgetSave.saved}
              error={newBudgetError}
            />
          </div>
        </DrawerContent>
      </Drawer>

      {/* ============ Drawer: Tambah Dana Tujuan ============ */}
      <Drawer open={!!contribGoal} onOpenChange={(o) => !o && setContribGoal(null)}>
        <DrawerContent className="flex flex-col h-auto max-h-[85svh] rounded-t-2xl">
          <DrawerHeader className="px-4 text-left">
            <DrawerTitle>Tambah Dana</DrawerTitle>
            <DrawerDescription className="break-words">
              {contribGoal
                ? `${contribGoal.name}: saat ini ${formatRupiah(contribGoal.currentAmount)} dari ${formatRupiah(contribGoal.targetAmount)}.`
                : ""}
            </DrawerDescription>
          </DrawerHeader>
          <div className="flex flex-1 min-h-0 flex-col">
            <div className="flex-1 min-h-0 overflow-y-auto scroll-thin overscroll-contain px-4 pb-4">
              <NumberField id="goal-amount" label="Nominal dana" value={gAmount} onChange={setGAmount} prefix placeholder="0" />
            </div>
            <DrawerActions
              onCancel={() => setContribGoal(null)}
              onConfirm={submitContribution}
              confirmLabel="Tambah"
              pending={contributeGoal.isPending}
              saved={contribSave.saved}
              error={contribError}
            />
          </div>
        </DrawerContent>
      </Drawer>

      {/* ============ Drawer: Tujuan Baru ============ */}
      <Drawer open={newGoalOpen} onOpenChange={(o) => !o && setNewGoalOpen(false)}>
        <DrawerContent className="flex flex-col h-auto max-h-[85svh] rounded-t-2xl">
          <DrawerHeader className="px-4 text-left">
            <DrawerTitle>Tujuan Baru</DrawerTitle>
            <DrawerDescription>Rencanakan tabungan dengan target yang jelas.</DrawerDescription>
          </DrawerHeader>
          <div className="flex flex-1 min-h-0 flex-col">
            <div className="flex-1 min-h-0 space-y-3 overflow-y-auto scroll-thin overscroll-contain px-4 pb-4">
              <div className="space-y-1.5">
                <Label htmlFor="goal-name">Nama tujuan</Label>
                <Input
                  id="goal-name"
                  value={gName}
                  onChange={(e) => setGName(e.target.value)}
                  placeholder="cth. DP Rumah, Kamera"
                  className="min-h-[44px]"
                />
              </div>
              <NumberField id="goal-target" label="Target dana" value={gTarget} onChange={setGTarget} prefix placeholder="0" />
              <div className="space-y-1.5">
                <Label htmlFor="goal-deadline">Deadline (opsional)</Label>
                <Input
                  id="goal-deadline"
                  type="date"
                  value={gDeadline}
                  onChange={(e) => setGDeadline(e.target.value)}
                  className="min-h-[44px] tabular"
                />
              </div>
            </div>
            <DrawerActions
              onCancel={() => setNewGoalOpen(false)}
              onConfirm={submitNewGoal}
              confirmLabel="Buat"
              pending={createGoal.isPending}
              saved={goalSave.saved}
              error={goalError}
            />
          </div>
        </DrawerContent>
      </Drawer>
    </div>
  );
}
