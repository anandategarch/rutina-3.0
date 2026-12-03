"use client";

/**
 * Editorial accents & stamps — sistem visual "Expressive Field Notes".
 *
 * Tiga skala ilustrasi Rutina (docs/DESIGN.md §4c):
 *   A. Signature ilustrasi (120–180px)      → `illustrations.tsx` (empty state)
 *   B. Editorial accents (20–64px)          → file INI: LeafSprig, TrailAccent,
 *                                              ReceiptDoodle, LeafBookmark
 *   C. Achievement stamps (koleksi piala)   → file INI: AchievementStamp,
 *                                              + DateStamp / SealCheck
 *
 * Aturan bahasa visual (satu keluarga dengan illustrations.tsx):
 *  - Stroke 1.6–2.2px, outline + soft fill, aksen dash/titik.
 *  - Semua warna lewat token semantik (`var(--garden)` dst.) — ikut dark mode,
 *    tanpa hex mentah di komponen.
 *  - Semua elemen dekoratif `aria-hidden` dan TIDAK menambah layout shift
 *    (viewBox tetap, ukuran via className).
 *  - Teks di DateStamp/AchievementStamp adalah DATA NYATA dari caller —
 *    dilarang mengarang angka/milestone demi menampilkan stempel.
 *  - Hemat: maksimal satu aksen per kartu/layar; aksen tidak boleh
 *    bersaing dengan angka & chart yang menyajikan data.
 */

import * as React from "react";
import { Lock, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

type AccentProps = { className?: string };

/* ============ B. Editorial accents (dekoratif — aria-hidden) ============ */

/** Cabang dua daun — aksen botanical kecil untuk kartu taman/garden. */
export function LeafSprig({ className }: AccentProps) {
  return (
    <svg viewBox="0 0 36 22" fill="none" aria-hidden="true" data-visual="leaf-sprig" className={cn("h-[22px] w-9", className)}>
      {/* ranting */}
      <path
        d="M3 20 C11 17, 22 12, 33 4"
        stroke="var(--garden-deep)"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      {/* daun bawah */}
      <path
        d="M14 16 C11 12, 11 8, 14 5 C19 7, 20 12, 17 16 Z"
        fill="var(--garden-soft)"
        stroke="var(--garden)"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      {/* daun atas */}
      <path
        d="M25 9 C24 5, 26 2, 30 1 C33 4, 32 8, 28 10 Z"
        fill="var(--garden-soft)"
        stroke="var(--garden)"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      {/* tunas kecil di ujung */}
      <circle cx="33" cy="4" r="1.6" fill="var(--gold)" opacity="0.85" />
    </svg>
  );
}

/** Bookmark daun — penanda halaman untuk keluarga visual Jurnal. */
export function LeafBookmark({ className }: AccentProps) {
  return (
    <svg viewBox="0 0 20 30" fill="none" aria-hidden="true" data-visual="leaf-bookmark" className={cn("h-[30px] w-5", className)}>
      {/* bentuk daun sebagai bookmark */}
      <path
        d="M10 2 C16.5 6.5, 17 15, 10 28 C3 15, 3.5 6.5, 10 2 Z"
        fill="var(--writer-soft)"
        stroke="var(--garden)"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      {/* tulang daun */}
      <path
        d="M10 6 V24 M10 12 L6.8 8.6 M10 16 L13.2 12.6"
        stroke="var(--garden)"
        strokeWidth="1.5"
        strokeLinecap="round"
        opacity="0.75"
      />
    </svg>
  );
}

/** Jalur latihan putus-putus + checkpoint + bendera garis akhir (studio). */
export function TrailAccent({ className }: AccentProps) {
  return (
    <svg viewBox="0 0 132 28" fill="none" aria-hidden="true" data-visual="trail-accent" className={cn("h-7 w-[132px]", className)}>
      {/* jalur */}
      <path
        d="M5 22 C26 10, 46 24, 68 13 C86 4, 104 8, 119 9"
        stroke="var(--studio)"
        strokeWidth="2"
        strokeLinecap="round"
        strokeDasharray="5 6"
      />
      {/* titik mulai */}
      <circle cx="5" cy="22" r="3.5" fill="var(--studio-soft)" stroke="var(--studio)" strokeWidth="1.8" />
      {/* checkpoint */}
      <circle cx="68" cy="13" r="2.4" fill="var(--card)" stroke="var(--studio-deep)" strokeWidth="1.6" />
      {/* bendera akhir */}
      <path d="M119 13 V3" stroke="var(--studio-deep)" strokeWidth="1.8" strokeLinecap="round" />
      <path
        d="M119 3 L128 5.5 L119 8.5 Z"
        fill="var(--studio-soft)"
        stroke="var(--studio-deep)"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Potongan kuitansi bergaris — aksen ledger untuk ringkasan kas (vault). */
export function ReceiptDoodle({ className }: AccentProps) {
  return (
    <svg viewBox="0 0 88 64" fill="none" aria-hidden="true" data-visual="receipt-doodle" className={cn("h-16 w-[88px]", className)}>
      {/* badan kuitansi dengan tepi bergerigi bawah */}
      <path
        d="M18 8 H70 V50 L65 54 L60 50 L55 54 L50 50 L45 54 L40 50 L35 54 L30 50 L25 54 L18 50 Z"
        fill="var(--vault-soft)"
        stroke="var(--vault)"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      {/* kepala kuitansi */}
      <path d="M26 17 h36" stroke="var(--vault-deep)" strokeWidth="2.2" strokeLinecap="round" opacity="0.85" />
      {/* baris nominal */}
      <path d="M26 26 h22" stroke="var(--vault)" strokeWidth="1.6" strokeLinecap="round" opacity="0.55" />
      <path d="M52 26 h12" stroke="var(--vault)" strokeWidth="1.6" strokeLinecap="round" opacity="0.4" />
      <path d="M26 33 h16" stroke="var(--vault)" strokeWidth="1.6" strokeLinecap="round" opacity="0.55" />
      <path d="M46 33 h18" stroke="var(--vault)" strokeWidth="1.6" strokeLinecap="round" opacity="0.4" />
      {/* garis total putus-putus */}
      <path
        d="M26 43 h36"
        stroke="var(--vault-deep)"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeDasharray="2.5 4.5"
      />
      {/* koin di samping */}
      <circle cx="80" cy="24" r="5.5" fill="var(--gold-soft)" stroke="var(--gold)" strokeWidth="1.6" />
    </svg>
  );
}

/** Tumpukan koin + koin melayang — aksen anggaran harian (keluarga vault, koin gold). */
export function CoinsDoodle({ className }: AccentProps) {
  return (
    <svg viewBox="0 0 64 44" fill="none" aria-hidden="true" data-visual="coins-doodle" className={cn("h-11 w-16", className)}>
      {/* tumpukan koin (bawah → atas, sisi menghubungkan tiap lapisan) */}
      <ellipse cx="26" cy="33" rx="15" ry="5.5" fill="var(--gold-soft)" stroke="var(--gold)" strokeWidth="1.8" />
      <path d="M11 33 v-7 M41 33 v-7" stroke="var(--gold)" strokeWidth="1.8" strokeLinecap="round" />
      <ellipse cx="26" cy="26" rx="15" ry="5.5" fill="var(--card)" stroke="var(--gold)" strokeWidth="1.8" />
      <path d="M11 26 v-7 M41 26 v-7" stroke="var(--gold)" strokeWidth="1.8" strokeLinecap="round" />
      <ellipse cx="26" cy="19" rx="15" ry="5.5" fill="var(--gold-soft)" stroke="var(--gold)" strokeWidth="1.8" />
      {/* koin melayang */}
      <circle cx="52" cy="12" r="7" fill="var(--gold-soft)" stroke="var(--gold)" strokeWidth="1.8" />
      <path d="M52 8.5 v7" stroke="var(--gold-deep)" strokeWidth="1.5" strokeLinecap="round" opacity="0.7" />
      {/* kilau */}
      <path d="M6 12 h3.5 M9.5 8.5 l2 -2" stroke="var(--gold)" strokeWidth="1.5" strokeLinecap="round" opacity="0.6" />
    </svg>
  );
}

/* ============ C. Stamps (label dengan teks/data nyata) ============ */

/** Bunga pres — aksen personal untuk kartu identitas (sampul jurnal). */
export function PressedFlower({ className }: AccentProps) {
  return (
    <svg viewBox="0 0 28 28" fill="none" aria-hidden="true" data-visual="pressed-flower" className={cn("h-7 w-7", className)}>
      {/* kelopak (5 arah, bentuk pres rata) */}
      {[0, 72, 144, 216, 288].map((deg) => (
        <ellipse
          key={deg}
          cx={14 + 6.4 * Math.cos((deg * Math.PI) / 180)}
          cy={14 + 6.4 * Math.sin((deg * Math.PI) / 180)}
          rx="4.6"
          ry="3.2"
          transform={`rotate(${deg} ${14 + 6.4 * Math.cos((deg * Math.PI) / 180)} ${14 + 6.4 * Math.sin((deg * Math.PI) / 180)})`}
          fill="var(--garden-soft)"
          stroke="var(--garden)"
          strokeWidth="1.5"
        />
      ))}
      {/* pusat emas */}
      <circle cx="14" cy="14" r="2.4" fill="var(--gold)" stroke="var(--gold-deep)" strokeWidth="1.2" />
    </svg>
  );
}

/**
 * DateStamp — stempel tanggal editorial: label kertas miring kecil dengan
 * border putus-putus. Teks WAJIB data nyata dari caller (mis. rentang pekan
 * aktual), bukan hiasan kosong.
 */
export function DateStamp({
  children,
  className,
  rotate = -1.5,
}: {
  children: React.ReactNode;
  className?: string;
  rotate?: number;
}) {
  return (
    <span
      style={{ transform: `rotate(${rotate}deg)` }}
      data-visual="date-stamp"
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 rounded-md border border-dashed border-border bg-card px-2 py-1 text-[11px] font-bold uppercase tracking-wide text-muted-foreground tabular",
        className
      )}
    >
      {children}
    </span>
  );
}

/**
 * SealCheck — segel bulat emas "hari ditutup" (milestone, disiplin tone gold).
 * Dekoratif (aria-hidden): makna tetap dibawa teks kartu di sebelahnya.
 */
export function SealCheck({ className }: AccentProps) {
  return (
    <svg
      viewBox="0 0 56 56"
      fill="none"
      aria-hidden="true"
      className={cn("h-11 w-11 shrink-0 -rotate-6", className)}
    >
      {/* ring luar putus-putus + ring dalam solid */}
      <circle cx="28" cy="28" r="26" stroke="var(--gold)" strokeWidth="1.8" strokeDasharray="2.5 3.5" />
      <circle cx="28" cy="28" r="20" fill="var(--gold-soft)" stroke="var(--gold)" strokeWidth="1.8" />
      {/* centang */}
      <path
        d="M19 28.5 L25 34.5 L37 21.5"
        stroke="var(--gold-deep)"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* titik perekat segel */}
      <circle cx="9" cy="28" r="1.7" fill="var(--gold)" opacity="0.8" />
      <circle cx="47" cy="28" r="1.7" fill="var(--gold)" opacity="0.8" />
    </svg>
  );
}

/**
 * AchievementStamp — stempel piala koleksi perjalanan (bukan badge game).
 *  - Bentuk dasar: dua ring (luar dashed, dalam solid) + ikon katalog.
 *  - Data: `date` = unlockedAt nyata (formatted caller) saat unlocked;
 *    `description` = deskripsi katalog saat terkunci. TANPA angka karangan.
 *  - Disiplin tone: gold = achievement/milestone SAJA (docs/DESIGN.md §1a);
 *    terkunci memakai netral + grayscale agar koleksi "menunggu diisi".
 */
export function AchievementStamp({
  icon: Icon,
  title,
  date,
  description,
  unlocked,
  className,
}: {
  icon: LucideIcon;
  title: string;
  /** Tanggal terbuka nyata (sudah diformat caller) — null saat terkunci. */
  date?: string | null;
  /** Deskripsi katalog untuk state terkunci. */
  description?: string;
  unlocked: boolean;
  className?: string;
}) {
  return (
    <div
      data-visual="achievement-stamp"
      className={cn(
        "relative flex flex-col items-center gap-1.5 rounded-xl p-2.5 text-center",
        unlocked ? "border border-gold/30 bg-gold-soft/60" : "border border-dashed border-border/80 bg-secondary/60",
        className
      )}
    >
      <span
        className="relative grid h-11 w-11 shrink-0 place-items-center"
        style={{ transform: unlocked ? "rotate(-2deg)" : "rotate(1.5deg)" }}
      >
        {/* ring stempel */}
        <svg viewBox="0 0 44 44" fill="none" aria-hidden="true" className="absolute inset-0 h-full w-full">
          {unlocked ? (
            <>
              <circle cx="22" cy="22" r="20.5" stroke="var(--gold)" strokeWidth="1.6" strokeDasharray="2 3" />
              <circle cx="22" cy="22" r="16" fill="var(--card)" stroke="var(--gold)" strokeWidth="1.8" />
            </>
          ) : (
            <>
              <circle cx="22" cy="22" r="20.5" stroke="var(--border)" strokeWidth="1.6" strokeDasharray="2 3" />
              <circle cx="22" cy="22" r="16" fill="var(--card)" stroke="var(--border)" strokeWidth="1.8" />
            </>
          )}
        </svg>
        <Icon
          className={cn("relative h-[18px] w-[18px]", unlocked ? "text-gold-deep" : "text-muted-foreground")}
          aria-hidden="true"
        />
        {!unlocked && (
          <Lock
            className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full bg-card p-[1.5px] text-muted-foreground"
            aria-hidden="true"
          />
        )}
      </span>
      <p
        className={cn(
          "line-clamp-2 min-h-[2rem] text-xs font-bold leading-tight",
          unlocked ? "text-gold-deep" : "text-muted-foreground"
        )}
      >
        {title}
      </p>
      {unlocked && date ? (
        <span data-visual="stamp-date" className="inline-flex items-center rounded-full bg-gold/15 px-1.5 py-0.5 text-[11px] font-semibold text-gold-deep tabular">
          {date}
        </span>
      ) : (
        <span data-visual="stamp-description" className="line-clamp-2 text-xs leading-tight text-muted-foreground">{description}</span>
      )}
    </div>
  );
}
