"use client";

/**
 * SavePop — momen sukses simpan yang cantik & konsisten untuk SEMUA inputan,
 * menggantikan toast hijau generik ("Transaksi tersimpan" dst).
 *
 * Bahasa desain (selaras docs/DESIGN.md):
 * - Kartu "stempel" kertas (bg-surface, border halus, shadow-soft editorial).
 * - Lencana lingkaran warna modul (garden/studio/vault/writer/gold) dengan
 *   centang yang digambar sendiri — satu bahasa dengan SaveButton.
 * - Sentuhan Caveat emas "tercatat rapi" — aksen field-notes, bukan dekorasi
 *   berlebihan; plus satu ranting daun tipis di sudut (Tier B editorial).
 * - Glow radial lembut di belakang kartu, memakai token (ikut mode gelap).
 *
 * Perilaku:
 * - Non-blocking: pointer-events-none, auto-tutup ±1,9 dtk (menyusul sheet
 *   yang menutup ±1,1 dtk setelah sukses — popup tetap terlihat sesaat).
 * - celebrate() dipanggil dari mana saja (module-level store); layer tunggal
 *   dimount di RutinaApp. Simpan berturut-turut menimpa konten + reset timer.
 * - role="status" + aria-live="polite" agar pembaca layar ikut mengumumkan.
 * - prefers-reduced-motion: MotionConfig global sudah meredam gerakan —
 *   animasi jatuh ke crossfade.
 */

import * as React from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";

export type SavePopTone = "garden" | "studio" | "vault" | "writer" | "gold";

type SavePopData = {
  id: number;
  title: string;
  sub?: string;
  tone: SavePopTone;
};

// ===== Store module-level: celebrate() bisa dipanggil dari komponen mana pun =====
let current: SavePopData | null = null;
let dismissTimer: number | null = null;
const listeners = new Set<(p: SavePopData | null) => void>();

function publish(data: SavePopData | null) {
  current = data;
  for (const l of listeners) l(data);
}

/** Tampilkan stempel sukses simpan. Tone = warna modul (default garden). */
export function celebrate(opts: { title: string; sub?: string; tone?: SavePopTone }) {
  if (typeof window === "undefined") return;
  if (dismissTimer !== null) window.clearTimeout(dismissTimer);
  publish({ id: Date.now(), title: opts.title, sub: opts.sub, tone: opts.tone ?? "garden" });
  dismissTimer = window.setTimeout(() => {
    dismissTimer = null;
    publish(null);
  }, 1_900);
}

// Lencana per modul — semua tone cukup gelap untuk centang putih (WCAG grafis).
const TONE_BADGE: Record<SavePopTone, string> = {
  garden: "bg-garden",
  studio: "bg-studio",
  vault: "bg-vault",
  writer: "bg-writer",
  gold: "bg-gold",
};

/** Centang digambar sendiri — pasangan SaveButton.DrawnCheck, ukuran lebih besar. */
function PopCheck() {
  return (
    <motion.svg
      aria-hidden="true"
      width="26"
      height="26"
      viewBox="0 0 24 24"
      fill="none"
      initial={{ scale: 0.55, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ type: "spring", stiffness: 480, damping: 24 }}
    >
      <motion.path
        d="M5 12.6l4.3 4.3L19 7.4"
        stroke="white"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.3, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
      />
    </motion.svg>
  );
}

/** Ranting daun kecil — aksen botani Tier B, samar dan tunggal. */
function LeafSprig({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 32 32"
      fill="none"
      className={cn("h-7 w-7", className)}
    >
      <path
        d="M6 26C10 18 16 12 26 8"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <path
        d="M26 8c-5 .4-8 2.4-9.6 5.2 3-.6 6.6-1.4 9.6-5.2Z"
        fill="currentColor"
        fillOpacity="0.8"
      />
      <path
        d="M15.4 15.6c-3.6-.4-6 .8-7.6 3 2.8-.2 5.8-.8 7.6-3Z"
        fill="currentColor"
        fillOpacity="0.55"
      />
    </svg>
  );
}

export function SavePopLayer() {
  const [mounted, setMounted] = React.useState(false);
  const [pop, setPop] = React.useState<SavePopData | null>(null);
  const reduced = !!useReducedMotion();

  React.useEffect(() => {
    setMounted(true);
    setPop(current);
    listeners.add(setPop);
    return () => {
      listeners.delete(setPop);
    };
  }, []);

  if (!mounted) return null;

  return createPortal(
    <AnimatePresence>
      {pop && (
        <motion.div
          key={pop.id}
          role="status"
          aria-live="polite"
          className="pointer-events-none fixed inset-0 z-[80] grid place-items-center px-8"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.22 } }}
          transition={{ duration: 0.16 }}
        >
          {/* Scrim redup — memisahkan momen stempel dari sheet yang ramai di
              belakangnya; non-blocking dan hangat, bukan gelap total */}
          <span aria-hidden="true" className="absolute inset-0 bg-[#141b16]/35" />

          {/* Glow radial lembut — token, ikut mode terang/gelap */}
          <motion.span
            aria-hidden="true"
            className="absolute h-72 w-72 rounded-full bg-[radial-gradient(closest-side,var(--garden-soft),transparent)]"
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 0.9, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.35, ease: "easeOut" }}
          />

          <motion.div
            className="relative flex w-full max-w-[260px] flex-col items-center gap-1.5 rounded-2xl border border-border bg-card px-7 pb-4 pt-6 text-center shadow-[0_18px_50px_-12px_rgba(20,27,22,0.45)]"
            initial={{ scale: 0.8, y: 14, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            exit={{ scale: 0.94, y: 6, opacity: 0, transition: { duration: 0.2 } }}
            transition={{ type: "spring", stiffness: 420, damping: 22 }}
          >
            {/* Aksen ranting di sudut kanan atas */}
            <LeafSprig className="absolute right-2.5 top-2.5 rotate-[24deg] text-garden/35" />

            {/* Lencana centang + denyut cincin sekali */}
            <div
              className={cn(
                "relative mb-1.5 grid h-12 w-12 place-items-center rounded-full",
                TONE_BADGE[pop.tone]
              )}
            >
              {!reduced && (
                <motion.span
                  aria-hidden="true"
                  className="absolute inset-0 rounded-full border-2 border-white/60"
                  initial={{ scale: 0.85, opacity: 0.65 }}
                  animate={{ scale: 1.45, opacity: 0 }}
                  transition={{ duration: 0.75, ease: "easeOut", delay: 0.05 }}
                />
              )}
              <PopCheck />
            </div>

            <p className="font-display text-[15px] font-bold leading-tight text-foreground">
              {pop.title}
            </p>
            {pop.sub && (
              <p className="text-xs leading-snug text-muted-foreground">{pop.sub}</p>
            )}

            {/* Tanda tangan field-notes: Caveat emas — identitas, bukan noise */}
            <span className="font-script text-lg leading-none text-gold">
              tercatat rapi
            </span>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}
