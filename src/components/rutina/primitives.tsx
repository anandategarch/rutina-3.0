"use client";

import * as React from "react";
import { ArrowLeft, ChevronDown, ChevronUp } from "lucide-react";
import { cn } from "@/lib/utils";

// ============ Screen header (mobile app bar) ============

export function ScreenHeader({
  title,
  subtitle,
  onBack,
  actions,
  tone = "stone",
}: {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  actions?: React.ReactNode;
  tone?: "stone" | "garden" | "studio" | "vault" | "writer";
}) {
  const toneText: Record<string, string> = {
    stone: "text-foreground",
    garden: "text-garden-deep",
    studio: "text-studio-deep",
    vault: "text-vault-deep",
    writer: "text-writer-deep",
  };
  return (
    <header className="sticky top-0 z-30 bg-background/95 supports-[backdrop-filter]:bg-background/75 backdrop-blur-md backdrop-saturate-150 pt-[max(0.75rem,env(safe-area-inset-top))] pb-2 px-4 border-b border-border/60">
      <div className="flex items-center gap-3">
        {onBack && (
          <button
            onClick={onBack}
            aria-label="Kembali"
            className="press h-11 w-11 rounded-full flex items-center justify-center bg-secondary text-foreground shrink-0"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
        )}
        <div className="min-w-0 flex-1">
          {/* Audit teks 2026-12: judul layar & subtitle selalu utuh — judul boleh
              membungkus 2 baris alih-alih ellipsis (UUPM "Essential Text
              Truncation" — Critical: nama penting butuh akses lengkap). */}
          <h1
            data-audit-full-label="screen-title"
            className={cn("text-xl font-bold leading-tight break-words", toneText[tone])}
          >
            {title}
          </h1>
          {subtitle && <p className="text-xs text-muted-foreground break-words leading-snug mt-0.5">{subtitle}</p>}
        </div>
        {actions && <div className="flex items-center gap-2 shrink-0">{actions}</div>}
      </div>
    </header>
  );
}

// ============ Section card ============

export function SectionCard({
  title,
  icon,
  action,
  children,
  className,
  tone,
}: {
  title?: string;
  icon?: React.ReactNode;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  tone?: "stone" | "garden" | "studio" | "vault" | "writer" | "gold" | "clay";
}) {
  const toneText: Record<string, string> = {
    stone: "text-foreground",
    garden: "text-garden-deep",
    studio: "text-studio-deep",
    vault: "text-vault-deep",
    writer: "text-writer-deep",
    // gold-deep: pasangan kontras benar di atas bg-card (gold #8a6b35 hanya 4.8:1
    // di light & 3:1 di dark — deep 7:1+ di kedua tema)
    gold: "text-gold-deep",
    clay: "text-clay-deep",
  };
  return (
    <section className={cn("bg-card rounded-xl border border-border/70 shadow-clay p-4 isolate", className)}>
      {(title || action) && (
        /* Audit teks 2026-12: judul section TIDAK boleh ellipsis hanya karena
           ada action di kanan ("Kalender Misi Bul…" pada 320px). Judul boleh
           membungkus 2 baris; ikon shrink-0 agar tidak dipipihkan; action
           tetap kanan (turun baris otomatis bila benar-benar tak muat —
           flex-wrap). */
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mb-3">
          {icon && <span className="shrink-0 self-center" aria-hidden="true">{icon}</span>}
          {title && (
            <h2
              data-audit-full-label="section-title"
              className={cn(
                "min-w-0 flex-1 text-sm font-bold tracking-wide uppercase leading-snug break-words",
                tone ? toneText[tone] : "text-foreground"
              )}
            >
              {title}
            </h2>
          )}
          {action && <div className="ml-auto shrink-0">{action}</div>}
        </div>
      )}
      {children}
    </section>
  );
}

// ============ Stat tile ============

const toneMap: Record<string, { bg: string; fg: string }> = {
  stone: { bg: "bg-secondary", fg: "text-foreground" },
  garden: { bg: "bg-garden-soft", fg: "text-garden-deep" },
  studio: { bg: "bg-studio-soft", fg: "text-studio-deep" },
  vault: { bg: "bg-vault-soft", fg: "text-vault-deep" },
  writer: { bg: "bg-writer-soft", fg: "text-writer-deep" },
  // gold-deep: 6.3:1 di light / 7.3:1 di dark pada bg-gold-soft (gold 4.2:1 — gagal AA)
  gold: { bg: "bg-gold-soft", fg: "text-gold-deep" },
  clay: { bg: "bg-clay-soft", fg: "text-clay-deep" },
};

export function StatTile({
  label,
  value,
  sub,
  icon,
  tone = "stone",
  className,
  chart,
  valueClassName,
}: {
  label: string;
  value: React.ReactNode;
  sub?: string;
  icon?: React.ReactNode;
  tone?: keyof typeof toneMap;
  className?: string;
  /** Visual mini (grafik/bars) ditampilkan di bawah nilai. */
  chart?: React.ReactNode;
  /** Override ukuran teks nilai (mis. `text-lg` untuk grid 3 kolom agar nilai uang tak terpotong). */
  valueClassName?: string;
}) {
  const t = toneMap[tone];
  return (
    <div className={cn("rounded-xl p-3 sm:p-4 min-w-0 shadow-soft", t.bg, className)}>
      {/* Audit teks 2026-12: label metrik wajib utuh — 3-kolom sempit dulu
          memotong "RATA-R…". Solusi 3 lapis: (1) label pakai langkah mikro
          11px (uppercase+tracked+semibold — langkah mikro resmi ramp DESIGN.md);
          (2) flex-wrap basis 56px: bila baris ikon+label tak muat, label turun
          ke baris sendiri — kata tidak pernah patah di tengah; (3) padding
          p-3 di mobile memberi konten ±64px di 320px sehingga kata 9 huruf
          ("Pemasukan") tetap muat utuh per baris. */}
      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 mb-1">
        {icon && <span className={cn(t.fg, "shrink-0 self-center")}>{icon}</span>}
        <span
          data-audit-full-label="stat-label"
          className={cn("min-w-0 flex-1 basis-14 text-[11px] font-semibold uppercase tracking-wide leading-snug break-words", t.fg)}
        >
          {label}
        </span>
      </div>
      {/* break-words bukan truncate (bento #39 "content fits cards"): nilai
          uang 3-kolom boleh lipat ke baris kedua alih-alih terpotong "…" */}
      <div className={cn("text-xl font-bold tabular leading-tight break-words", valueClassName, t.fg)}>{value}</div>
      {sub && <div className="text-[11px] text-muted-foreground mt-0.5 break-words leading-snug">{sub}</div>}
      {chart && <div className="mt-2 -mx-0.5">{chart}</div>}
    </div>
  );
}

// ============ Empty state ============

export function EmptyState({
  icon,
  illustration,
  title,
  description,
  action,
}: {
  icon: React.ReactNode;
  /** Ilustrasi SVG opsional (gaya line-art Field Notes) — menggantikan kotak ikon. */
  illustration?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center text-center py-8 px-4">
      {illustration ? (
        /* Ilustrasi Field Notes sudah aria-hidden dari pembuatnya; jarak bawah
           setara kotak ikon agar ritme kartu tetap sama. */
        <div className="mb-3">{illustration}</div>
      ) : (
        <div className="h-14 w-14 rounded-xl bg-secondary flex items-center justify-center text-muted-foreground mb-3 shadow-soft">
          {icon}
        </div>
      )}
      <p className="font-semibold text-foreground text-sm break-words">{title}</p>
      {description && <p className="text-sm text-muted-foreground mt-1 max-w-[260px] leading-relaxed break-words">{description}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}

// ============ Show-all toggle (progressive disclosure daftar) ============

/**
 * Tombol disclosure "+n" untuk daftar panjang (ux-guidelines #84 Truncation with
 * expand option, #115 operable +n disclosure). Menampilkan sisa item tersembunyi
 * dan bisa di-collapse kembali. Selalu touch target >= 44px.
 */
export function ShowAllToggle({
  total,
  visibleCount,
  expanded,
  onToggle,
  controlsId,
  labelAll = "Lihat semua",
  labelLess = "Tampilkan lebih sedikit",
}: {
  total: number;
  visibleCount: number;
  expanded: boolean;
  onToggle: () => void;
  /** id elemen daftar yang dikontrol, untuk aria-controls */
  controlsId?: string;
  labelAll?: string;
  labelLess?: string;
}) {
  const hidden = Math.max(0, total - visibleCount);
  if (!expanded && hidden <= 0) return null;
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={expanded}
      aria-controls={controlsId}
      className="press flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold text-muted-foreground transition-colors hover:text-garden-deep"
    >
      {expanded ? (
        <>
          <ChevronUp className="size-3.5" aria-hidden="true" />
          {labelLess}
        </>
      ) : (
        <>
          <ChevronDown className="size-3.5" aria-hidden="true" />
          {labelAll} ({total})
        </>
      )}
    </button>
  );
}

// ============ Progress ring ============

export function ProgressRing({
  progress,
  size = 64,
  stroke = 7,
  color = "var(--primary)",
  trackColor = "var(--secondary)",
  children,
}: {
  progress: number; // 0..1
  size?: number;
  stroke?: number;
  color?: string;
  trackColor?: string;
  children?: React.ReactNode;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const clamped = Math.min(1, Math.max(0, progress));
  // Mount-fill (quick-ref state-transition): render pertama memakai offset
  // penuh (ring kosong) lalu flip ke target lewat rAF agar transisi
  // stroke-dashoffset berjalan sekali saat mount. Nilai role="progressbar"
  // (aria-*) selalu final sejak render pertama — hanya path visual yang
  // dianimasikan; flip pakai useEffect+rAF, bukan animationend (ux #119),
  // sehingga reduced-motion tetap menampilkan nilai final segera.
  const [filled, setFilled] = React.useState(false);
  React.useEffect(() => {
    const id = requestAnimationFrame(() => setFilled(true));
    return () => cancelAnimationFrame(id);
  }, []);
  return (
    <div
      className="relative shrink-0"
      style={{ width: size, height: size }}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(clamped * 100)}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={trackColor} strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={filled ? c * (1 - clamped) : c}
          style={{
            transition: "stroke-dashoffset var(--motion-slow) var(--ease-out)",
            filter: `drop-shadow(0 1px 2px color-mix(in srgb, ${color} 25%, transparent))`,
          }}
        />
      </svg>
      {/* #1 grid place-items-center: satu deklarasi meratakan overlay di
          kedua sumbu (block + inline), aman utk konten dinamis dua baris. */}
      <div className="absolute inset-0 grid place-items-center">{children}</div>
    </div>
  );
}

// ============ Pill / chip ============

export function Pill({
  children,
  tone = "stone",
  className,
}: {
  children: React.ReactNode;
  tone?: keyof typeof toneMap;
  className?: string;
}) {
  const t = toneMap[tone];
  return (
    <span
      className={cn(
        "inline-flex min-w-0 max-w-full items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold",
        t.bg,
        t.fg,
        className
      )}
    >
      {children}
    </span>
  );
}

// ============ Category maps ============

export const HABIT_CATEGORY_META: Record<string, { label: string; tone: keyof typeof toneMap }> = {
  health: { label: "Kesehatan", tone: "garden" },
  productivity: { label: "Produktivitas", tone: "studio" },
  mind: { label: "Pikiran", tone: "writer" },
  finance: { label: "Keuangan", tone: "vault" },
  // §1a: gold = milestone SAJA, vault = keuangan SAJA — Sosial kini studio
  // (energik) dan Belajar writer (pengetahuan) agar chip kategori tidak
  // terbaca sebagai milestone/transaksi (audit visual 3.0 P2).
  social: { label: "Sosial", tone: "studio" },
  learning: { label: "Belajar", tone: "writer" },
};

export const TIME_OF_DAY_META: Record<string, { label: string }> = {
  morning: { label: "Pagi" },
  afternoon: { label: "Siang" },
  evening: { label: "Malam" },
  anytime: { label: "Kapan saja" },
};
