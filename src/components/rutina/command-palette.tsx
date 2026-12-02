"use client";

/**
 * Palet Perintah (Ctrl/Cmd+K) — fitur bawaan aplikasi profesional untuk
 * keyboard-first: navigasi 7 layar, aksi cepat pencatatan, dan jembatan ke
 * Pencarian Cepat, semuanya dari satu kolom ketik.
 *
 * Peran vs fitur yang sudah ada (jangan digandakan):
 * - Pencarian Cepat (quick-search-sheet) tetap pencari data lintas modul untuk
 *   SENTUH — sheet-nya dioptimalkan mobile. Palet ini antarmuka KEYBOARD:
 *   ketuk Ctrl/Cmd+K, panah, Enter, selesai.
 * - Ketik ≥2 huruf di palet → satu baris "Cari …" menyerahkan kueri ke
 *   Pencarian Cepat (via store.searchQuery) alih-alih menduplikasi API cari.
 *
 * Desain (docs/DESIGN.md): kartu kertas token app, ikon per modul memakai
 * tone-soft masing-masing (metadata, bukan warna aksi), radius 2xl, tanpa
 * animasi berlebih — masuk keluar memakai animate-in bawaan Dialog.
 *
 * Aksesibilitas: role="listbox"/"option" + aria-activedescendant, panah/
 * Home/End/Enter, Esc ditangani Radix, label input eksplisit, item ≥44px.
 */

import * as React from "react";
import {
  Search,
  Home,
  Dumbbell,
  Wallet,
  Sprout,
  NotebookText,
  BarChart3,
  UserRound,
  PenLine,
  UtensilsCrossed,
  HeartPulse,
  Plus,
  CornerDownLeft,
  Keyboard,
  SearchIcon,
} from "lucide-react";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { useRutinaStore, type RutinaPage } from "@/store/rutina";
import { haptic } from "@/lib/rutina/haptics";
import { cn } from "@/lib/utils";

type PaletteItem = {
  id: string;
  label: string;
  desc?: string;
  keywords: string;
  icon: React.ElementType;
  tone: string;
  run: () => void;
};

type PaletteGroup = {
  title: string;
  items: PaletteItem[];
};

/** Chip tombol keyboard kecil — konsisten di palet & dialog pintasan. */
export function Kbd({ children }: { children: React.ReactNode }) {
  return (
    <kbd className="inline-flex min-w-[20px] items-center justify-center rounded-md border border-border bg-secondary px-1.5 py-0.5 font-sans text-[10px] font-bold text-muted-foreground">
      {children}
    </kbd>
  );
}

const IS_MAC =
  typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.userAgent);
const MOD_KEY = IS_MAC ? "⌘" : "Ctrl";

export function CommandPalette() {
  const open = useRutinaStore((s) => s.paletteOpen);
  const shortcutsOpen = useRutinaStore((s) => s.shortcutsOpen);
  const setPaletteOpen = useRutinaStore((s) => s.setPaletteOpen);
  const setShortcutsOpen = useRutinaStore((s) => s.setShortcutsOpen);
  const setQuickAction = useRutinaStore((s) => s.setQuickAction);
  const setPage = useRutinaStore((s) => s.setPage);
  const setSearchOpen = useRutinaStore((s) => s.setSearchOpen);

  const [query, setQuery] = React.useState("");
  const [active, setActive] = React.useState(0);
  const listRef = React.useRef<HTMLDivElement>(null);

  // Buka bersih: kueri lama dibuang, pilihan kembali ke atas.
  React.useEffect(() => {
    if (open) {
      setQuery("");
      setActive(0);
    }
  }, [open]);

  const close = () => setPaletteOpen(false);

  const goto = (p: RutinaPage) => {
    haptic("light");
    setPage(p);
    close();
  };

  const groups: PaletteGroup[] = React.useMemo(() => {
    const nav: PaletteItem[] = [
      { id: "nav-home", label: "Beranda", desc: "Agenda & Tutup Hari", keywords: "beranda home utama", icon: Home, tone: "bg-garden-soft text-garden-deep", run: () => goto("home") },
      { id: "nav-fitness", label: "Bugar", desc: "Latihan, asupan, tubuh", keywords: "bugar fitness latihan olahraga", icon: Dumbbell, tone: "bg-studio-soft text-studio-deep", run: () => goto("fitness") },
      { id: "nav-finance", label: "Keuangan", desc: "Kas, anggaran, tabungan", keywords: "keuangan uang kas dompet transaksi", icon: Wallet, tone: "bg-vault-soft text-vault-deep", run: () => goto("finance") },
      { id: "nav-habits", label: "Kebiasaan", desc: "Taman Pertumbuhan", keywords: "kebiasaan habit misi taman", icon: Sprout, tone: "bg-garden-soft text-garden-deep", run: () => goto("habits") },
      { id: "nav-journal", label: "Jurnal", desc: "Ruang Tulis", keywords: "jurnal catatan tulis refleksi", icon: NotebookText, tone: "bg-writer-soft text-writer-deep", run: () => goto("journal") },
      { id: "nav-stats", label: "Statistik", desc: "Observatorium data", keywords: "statistik grafik data piala", icon: BarChart3, tone: "bg-gold-soft text-gold-deep", run: () => goto("stats") },
      { id: "nav-profile", label: "Profil", desc: "Pengaturan & cadangan", keywords: "profil pengaturan tema cadangan ekspor", icon: UserRound, tone: "bg-secondary text-foreground", run: () => goto("profile") },
    ];
    const quick: PaletteItem[] = [
      { id: "qa-hub", label: "Tindakan Cepat", desc: "Semua pilihan pencatatan", keywords: "tindakan cepat hub tambah", icon: Plus, tone: "bg-garden-soft text-garden-deep", run: () => { haptic("light"); setQuickAction(null); useRutinaStore.getState().setHubOpen(true); close(); } },
      { id: "qa-transaction", label: "Catat Transaksi", desc: "Masuk, keluar, transfer", keywords: "catat transaksi keuangan uang", icon: Wallet, tone: "bg-vault-soft text-vault-deep", run: () => { haptic("light"); setQuickAction("transaction"); close(); } },
      { id: "qa-habit", label: "Tambah Kebiasaan", desc: "Tanam misi baru", keywords: "tambah kebiasaan habit misi", icon: Sprout, tone: "bg-garden-soft text-garden-deep", run: () => { haptic("light"); setQuickAction("habit"); close(); } },
      { id: "qa-journal", label: "Catatan Jurnal", desc: "Tulis refleksi hari ini", keywords: "tulis jurnal catatan refleksi", icon: PenLine, tone: "bg-writer-soft text-writer-deep", run: () => { haptic("light"); setQuickAction("journal"); close(); } },
      { id: "qa-workout", label: "Catat Latihan", desc: "Kardio atau beban", keywords: "catat latihan olahraga workout", icon: Dumbbell, tone: "bg-studio-soft text-studio-deep", run: () => { haptic("light"); setQuickAction("workout"); close(); } },
      { id: "qa-food", label: "Catat Asupan", desc: "Makanan & kalori", keywords: "catat asupan makanan kalori", icon: UtensilsCrossed, tone: "bg-studio-soft text-studio-deep", run: () => { haptic("light"); setQuickAction("food"); close(); } },
      { id: "qa-checkin", label: "Check-in Harian", desc: "Mood, energi, tidur", keywords: "check in harian mood energi tidur", icon: HeartPulse, tone: "bg-gold-soft text-gold-deep", run: () => { haptic("light"); setQuickAction("checkin"); close(); } },
    ];
    const tools: PaletteItem[] = [
      { id: "tool-search", label: "Pencarian Cepat", desc: "Cari data di semua modul", keywords: "cari pencarian search data", icon: SearchIcon, tone: "bg-secondary text-foreground", run: () => { haptic("light"); setSearchOpen(true); close(); } },
      { id: "tool-shortcuts", label: "Pintasan Keyboard", desc: "Daftar semua kombinasi tombol", keywords: "pintasan keyboard shortcut bantuan", icon: Keyboard, tone: "bg-secondary text-foreground", run: () => { setPaletteOpen(false); setShortcutsOpen(true); } },
    ];

    const q = query.trim().toLowerCase();
    const match = (it: PaletteItem) =>
      !q || it.label.toLowerCase().includes(q) || it.keywords.includes(q) || (it.desc ?? "").toLowerCase().includes(q);

    const filtered: PaletteGroup[] = [
      { title: "Navigasi", items: nav.filter(match) },
      { title: "Aksi Cepat", items: quick.filter(match) },
      { title: "Lainnya", items: tools.filter(match) },
    ].filter((g) => g.items.length > 0);

    // Ketik ≥2 huruf → serahkan ke Pencarian Cepat (satu baris, bukan duplikasi API)
    if (q.length >= 2) {
      filtered.push({
        title: "Pencarian data",
        items: [
          {
            id: "search-delegate",
            label: `Cari "${query.trim()}" di Pencarian Cepat`,
            desc: "Kebiasaan, transaksi, catatan, latihan, dompet",
            keywords: "",
            icon: Search,
            tone: "bg-garden-soft text-garden-deep",
            run: () => {
              haptic("light");
              useRutinaStore.setState({ searchQuery: query.trim() });
              setSearchOpen(true);
              close();
            },
          },
        ],
      });
    }
    return filtered;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, open]);

  // Daftar pipih untuk navigasi panah (urutan sama dengan render).
  const flat = React.useMemo(() => groups.flatMap((g) => g.items), [groups]);
  React.useEffect(() => {
    setActive(0);
  }, [flat.length]);

  const runItem = (it: PaletteItem) => {
    it.run();
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((i) => Math.min(i + 1, flat.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (e.key === "Home") {
      e.preventDefault();
      setActive(0);
    } else if (e.key === "End") {
      e.preventDefault();
      setActive(flat.length - 1);
    } else if (e.key === "Enter") {
      e.preventDefault();
      const it = flat[active];
      if (it) runItem(it);
    }
  };

  // Jaga elemen aktif terlihat saat berpindah dengan panah.
  React.useEffect(() => {
    const el = listRef.current?.querySelector(`[data-idx="${active}"]`);
    el?.scrollIntoView({ block: "nearest" });
  }, [active]);

  return (
    <>
      <Dialog open={open} onOpenChange={setPaletteOpen}>
        <DialogContent
          className="top-[8svh] left-1/2 max-h-[80svh] w-[calc(100%-2rem)] translate-y-0 gap-0 overflow-hidden rounded-2xl border-border bg-background p-0 shadow-lift sm:max-w-[440px]"
          onOpenAutoFocus={(e) => e.preventDefault()}
          onKeyDown={onKeyDown}
          aria-describedby={undefined}
        >
          <div className="sr-only">
            <DialogTitle>Palet Perintah</DialogTitle>
            <DialogDescription>Navigasi dan aksi cepat Rutina.</DialogDescription>
          </div>
          {/* Kolom ketik — fokus otomatis via ref agar kursor siap ketik */}
          <div className="relative border-b border-border/70">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <input
              ref={(el) => {
                if (open) el?.focus();
              }}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Ketik perintah, layar, atau kata kunci…"
              aria-label="Kolom perintah palet"
              aria-controls="rutina-palette-list"
              role="combobox"
              aria-expanded="true"
              aria-activedescendant={flat[active] ? `cmd-item-${flat[active].id}` : undefined}
              className="min-h-[52px] w-full bg-transparent py-3.5 pl-11 pr-4 text-sm font-semibold outline-none placeholder:text-muted-foreground"
              maxLength={60}
              autoComplete="off"
              spellCheck={false}
            />
            <span className="absolute right-3 top-1/2 -translate-y-1/2">
              <Kbd>Esc</Kbd>
            </span>
          </div>

          <div
            id="rutina-palette-list"
            role="listbox"
            aria-label="Daftar perintah"
            ref={listRef}
            className="max-h-[min(52svh,380px)] overflow-y-auto overscroll-contain scroll-thin p-2"
          >
            {flat.length === 0 && (
              <p className="px-3 py-6 text-center text-sm text-muted-foreground">
                Tidak ada perintah yang cocok.
              </p>
            )}
            {groups.map((group) => (
              <div key={group.title} className="mb-1 last:mb-0">
                <p className="px-3 pb-1 pt-2 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
                  {group.title}
                </p>
                {group.items.map((it) => {
                  const idx = flat.indexOf(it);
                  const Icon = it.icon;
                  const isActive = idx === active;
                  return (
                    <button
                      key={it.id}
                      id={`cmd-item-${it.id}`}
                      data-idx={idx}
                      role="option"
                      aria-selected={isActive}
                      onMouseEnter={() => setActive(idx)}
                      onClick={() => runItem(it)}
                      className={cn(
                        "press flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3 py-2 text-left",
                        isActive ? "bg-secondary" : "hover:bg-secondary/50"
                      )}
                    >
                      <span className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-lg shadow-soft", it.tone)}>
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-bold leading-tight">{it.label}</span>
                        {it.desc && (
                          <span className="block truncate text-xs text-muted-foreground leading-snug">{it.desc}</span>
                        )}
                      </span>
                      {isActive && (
                        <CornerDownLeft className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                      )}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>

          <div className="flex items-center gap-2 border-t border-border/70 px-4 py-2.5 text-[11px] text-muted-foreground">
            <Kbd>↑</Kbd>
            <Kbd>↓</Kbd>
            <span>navigasi</span>
            <Kbd>Enter</Kbd>
            <span>pilih</span>
            <span className="ml-auto flex items-center gap-1.5">
              <Kbd>{MOD_KEY}</Kbd>
              <Kbd>K</Kbd>
            </span>
          </div>
        </DialogContent>
      </Dialog>

      <ShortcutsDialog open={shortcutsOpen} onOpenChange={setShortcutsOpen} modKey={MOD_KEY} />
    </>
  );
}

const SHORTCUT_ROWS: { keys: string[]; label: string }[] = [
  { keys: ["g", "h"], label: "Ke Beranda" },
  { keys: ["g", "b"], label: "Ke Bugar" },
  { keys: ["g", "u"], label: "Ke Keuangan" },
  { keys: ["g", "k"], label: "Ke Kebiasaan" },
  { keys: ["g", "j"], label: "Ke Jurnal" },
  { keys: ["g", "s"], label: "Ke Statistik" },
  { keys: ["g", "p"], label: "Ke Profil" },
  { keys: ["n"], label: "Buka Tindakan Cepat" },
];

function ShortcutsDialog({
  open,
  onOpenChange,
  modKey,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  modKey: string;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[80svh] overflow-y-auto scroll-thin rounded-2xl border-border bg-background sm:max-w-[380px]">
        <DialogTitle className="font-display text-base font-bold">Pintasan Keyboard</DialogTitle>
        <DialogDescription className="text-xs">
          Di desktop, semua layar bisa dicapai tanpa mouse.
        </DialogDescription>
        <div className="rounded-xl border border-border/70 divide-y divide-border/50 overflow-hidden">
          <div className="flex min-h-[44px] items-center justify-between gap-3 px-3 py-2">
            <span className="text-sm font-semibold">Palet Perintah</span>
            <span className="flex items-center gap-1">
              <Kbd>{modKey}</Kbd>
              <Kbd>K</Kbd>
            </span>
          </div>
          <div className="flex min-h-[44px] items-center justify-between gap-3 px-3 py-2">
            <span className="text-sm font-semibold">Daftar pintasan ini</span>
            <Kbd>?</Kbd>
          </div>
          {SHORTCUT_ROWS.map((row) => (
            <div key={row.label} className="flex min-h-[44px] items-center justify-between gap-3 px-3 py-2">
              <span className="text-sm font-semibold">{row.label}</span>
              <span className="flex items-center gap-1">
                {row.keys.map((k, i) => (
                  <Kbd key={i}>{k}</Kbd>
                ))}
              </span>
            </div>
          ))}
        </div>
        <p className="text-xs leading-snug text-muted-foreground">
          Pintasan huruf tidak aktif saat sedang mengetik di kolom input atau saat lembar/dialog terbuka.
        </p>
      </DialogContent>
    </Dialog>
  );
}
