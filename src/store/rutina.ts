"use client";

import { create } from "zustand";
import type { Transaction } from "@/types/rutina";

export type MainTab = "home" | "fitness" | "finance" | "habits";
export type RutinaPage = MainTab | "journal" | "stats" | "profile";
export type QuickAction =
  | "habit"
  | "journal"
  | "transaction"
  | "workout"
  | "food"
  | "checkin"
  | null;

/** Tab aktif layar Bugar (audit P3: bertahan saat berpindah modul). */
export type FitnessTab = "latihan" | "asupan" | "tubuh";

/** Filter arus kas di layar Keuangan (audit P3: bertahan saat berpindah modul). */
export type FinanceTxFilter = "all" | "income" | "expense" | "transfer";

export interface FinanceView {
  year: number;
  /** 0-based (Januari = 0) — selaras Date.getMonth(). */
  monthIdx: number;
  typeFilter: FinanceTxFilter;
  /** Teks pencarian mentah — debounce tetap lokal di layar. */
  search: string;
}

export interface JournalView {
  search: string;
  folder: string;
  mood: string | null;
  pinned: boolean;
}

/** Prefill opsional untuk sheet jurnal (mis. prompt refleksi harian). */
export interface JournalPrefillPayload {
  title?: string;
  content?: string;
  folder?: string;
}

/**
 * Prefill opsional untuk sheet transaksi — treatment "Catat Mundur" dari
 * kartu Hari Bolong (The Vault): tanggal hari bolong terisi otomatis.
 */
export interface TransactionPrefillPayload {
  date?: string;
  note?: string;
}

interface RutinaState {
  page: RutinaPage;
  hubOpen: boolean;
  quickAction: QuickAction;
  /** Pencarian cepat lintas modul (sheet terpisah dari hub agar input tetap hidup). */
  searchOpen: boolean;
  /** Palet perintah keyboard (Ctrl/Cmd+K, desktop) — pemandu navigasi & aksi. */
  paletteOpen: boolean;
  /** Dialog daftar pintasan keyboard (?). Pasangan palet perintah. */
  shortcutsOpen: boolean;
  /**
   * Kueri yang diserahkan ke Pencarian Cepat (mis. dari palet perintah):
   * dibaca sekali saat sheet terbuka lalu dibersihkan.
   */
  searchQuery: string;
  /** Prefill jurnal aktif; dibersihkan oleh app-shell saat sheet jurnal ditutup (closeJournal). */
  journalPrefill: JournalPrefillPayload | null;
  /** Prefill transaksi aktif; dibersihkan oleh app-shell saat sheet transaksi ditutup. */
  transactionPrefill: TransactionPrefillPayload | null;
  /**
   * Transaksi yang sedang DIEDIT (audit P2: koreksi pencatatan). Mode ubah
   * dan mode buat saling meniadakan: openTransactionSheet() mengosongkan ini,
   * editTransaction() mengosongkan prefill — satu sheet, dua peran.
   */
  transactionEdit: Transaction | null;
  setPage: (p: RutinaPage) => void;
  setHubOpen: (open: boolean) => void;
  setQuickAction: (a: QuickAction) => void;
  setSearchOpen: (open: boolean) => void;
  setPaletteOpen: (open: boolean) => void;
  setShortcutsOpen: (open: boolean) => void;
  /**
   * Buka sheet jurnal; tanpa argumen = form bersih (prefill lama dibuang),
   * dengan prefill = isi form otomatis (dipakai prompt refleksi).
   */
  openJournalSheet: (prefill?: JournalPrefillPayload) => void;
  /**
   * Buka sheet transaksi; tanpa argumen = form bersih, dengan prefill =
   * tanggal/catatan terisi otomatis (dipakai treatment Catat Mundur).
   * Selalu keluar dari mode ubah — memanggil ini berarti membuat baru.
   */
  openTransactionSheet: (prefill?: TransactionPrefillPayload) => void;
  /** Buka sheet transaksi dalam MODE UBAH dengan nilai awal dari transaksi terpilih. */
  editTransaction: (tx: Transaction) => void;
  /** Tab aktif layar Bugar — bertahan saat berpindah modul (audit P3). */
  fitnessTab: FitnessTab;
  setFitnessTab: (t: FitnessTab) => void;
  /** Filter Mutasi Transaksi (bulan/tipe/pencarian) — bertahan saat berpindah modul. */
  financeView: FinanceView;
  setFinanceView: (patch: Partial<FinanceView>) => void;
  /** Filter daftar jurnal (pencarian/folder/mood/pinned) — bertahan saat berpindah modul. */
  journalView: JournalView;
  setJournalView: (patch: Partial<JournalView>) => void;
}

export const useRutinaStore = create<RutinaState>((set) => ({
  page: "home",
  hubOpen: false,
  quickAction: null,
  searchOpen: false,
  paletteOpen: false,
  shortcutsOpen: false,
  searchQuery: "",
  journalPrefill: null,
  transactionPrefill: null,
  transactionEdit: null,
  setPage: (p) => set({ page: p, hubOpen: false }),
  setHubOpen: (open) => set({ hubOpen: open }),
  setQuickAction: (a) => set({ quickAction: a, hubOpen: false }),
  setSearchOpen: (open) => set({ searchOpen: open, hubOpen: false }),
  setPaletteOpen: (open) => set({ paletteOpen: open, hubOpen: false }),
  setShortcutsOpen: (open) => set({ shortcutsOpen: open }),
  openJournalSheet: (prefill) =>
    set({ journalPrefill: prefill ?? null, quickAction: "journal", hubOpen: false }),
  openTransactionSheet: (prefill) =>
    set({
      transactionPrefill: prefill ?? null,
      transactionEdit: null,
      quickAction: "transaction",
      hubOpen: false,
    }),
  editTransaction: (tx) =>
    set({ transactionEdit: tx, transactionPrefill: null, quickAction: "transaction", hubOpen: false }),
  // ===== UI state lintas-modul (audit P3: "pertahankan tab/filter saat
  // berpindah modul") — hidup di memori sesi; kembali ke layar menemukan
  // keadaan terakhir tanpa localStorage. =====
  fitnessTab: "latihan",
  setFitnessTab: (t) => set({ fitnessTab: t }),
  financeView: {
    year: new Date().getFullYear(),
    monthIdx: new Date().getMonth(),
    typeFilter: "all",
    search: "",
  },
  setFinanceView: (patch) =>
    set({ financeView: { ...useRutinaStore.getState().financeView, ...patch } }),
  journalView: { search: "", folder: "Semua", mood: null, pinned: false },
  setJournalView: (patch) =>
    set({ journalView: { ...useRutinaStore.getState().journalView, ...patch } }),
}));
