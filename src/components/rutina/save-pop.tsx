"use client";

/**
 * SavePop — momen sukses aksi yang cantik & konsisten untuk SEMUA inputan dan
 * aksi status (simpan, hapus, arsip, pulihkan, salin, unduh, undo), menggantikan
 * toast generik (termasuk toast hijau "berhasil disimpan/dihapus").
 *
 * Bahasa desain (selaras docs/DESIGN.md):
 * - Kartu "stempel" kertas (bg-surface, border halus, shadow-soft editorial).
 * - Lencana lingkaran warna modul (garden/studio/vault/writer/gold) dengan
 *   ikon yang digambar sendiri — satu bahasa dengan SaveButton.DrawnCheck.
 * - Sentuhan Caveat emas — aksen field-notes, bukan dekorasi berlebihan; plus
 *   satu ranting daun tipis di sudut (Tier B editorial).
 * - Glow radial lembut di belakang kartu mengikuti warna modul (token, ikut
 *   mode gelap).
 *
 * Kind (varian aksi) — ANIMASI SELALU SAMA (stempel spring + denyut cincin);
 * yang berubah hanya ikon lencana dan tanda Caveat di bawahnya:
 * - save     centang      "tercatat rapi"    — simpan semua inputan
 * - delete   silang       "bersih kembali"   — hapus transaksi/anggaran/catatan/dll
 * - archive  kotak arsip  "istirahat sejenak" — arsip kebiasaan
 * - restore  tunas tumbuh "kembali tumbuh"    — pulihkan arsip / cadangan
 * - copy     lembar ganda "siap ditempel"     — salin rekap ke clipboard
 * - download panah unduh  "sudah di tanganmu" — ekspor JSON/CSV
 * - undo     panah putar  "jeda dulu"         — batal check-in
 * - leaf     ranting daun "sudah disesuaikan" — pelepasan pelindung (netral)
 * - piala    cawan piala  "piala baru"       — prestasi terbuka (evaluator)
 *
 * Perilaku:
 * - Non-blocking: pointer-events-none, auto-tutup ±1,9 dtk (menyusul sheet
 *   yang menutup ±1,1 dtk setelah sukses — popup tetap terlihat sesaat).
 * - celebrate() dipanggil dari mana saja (module-level store); layer tunggal
 *   dimount di RutinaApp. Aksi berturut-turut menimpa konten + reset timer.
 * - role="status" + aria-live="polite" agar pembaca layar ikut mengumumkan.
 * - prefers-reduced-motion: MotionConfig global sudah meredam gerakan —
 *   animasi jatuh ke crossfade.
 */

import * as React from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";
import { haptic } from "@/lib/rutina/haptics";

export type SavePopTone = "garden" | "studio" | "vault" | "writer" | "gold";
export type SavePopKind =
  | "save"
  | "delete"
  | "archive"
  | "restore"
  | "copy"
  | "download"
  | "undo"
  | "leaf"
  | "piala";

type SavePopData = {
  id: number;
  title: string;
  sub?: string;
  tone: SavePopTone;
  kind: SavePopKind;
};

// ===== Store module-level: celebrate() bisa dipanggil dari komponen mana pun =====
let current: SavePopData | null = null;
let dismissTimer: number | null = null;
const listeners = new Set<(p: SavePopData | null) => void>();

function publish(data: SavePopData | null) {
  current = data;
  for (const l of listeners) l(data);
}

/** Tampilkan stempel sukses aksi. Tone = warna modul, kind = varian aksi. */
export function celebrate(opts: {
  title: string;
  sub?: string;
  tone?: SavePopTone;
  kind?: SavePopKind;
}) {
  if (typeof window === "undefined") return;
  // Getar halus dua ketukan — momen "tercatat rapi" kini terasa di tangan
  // (Vibration API, no-op di platform tanpa dukungan).
  haptic("success");
  if (dismissTimer !== null) window.clearTimeout(dismissTimer);
  publish({
    id: Date.now(),
    title: opts.title,
    sub: opts.sub,
    tone: opts.tone ?? "garden",
    kind: opts.kind ?? "save",
  });
  dismissTimer = window.setTimeout(() => {
    dismissTimer = null;
    publish(null);
  }, 1_900);
}

// Lencana per modul — semua tone cukup gelap untuk ikon putih (WCAG grafis).
const TONE_BADGE: Record<SavePopTone, string> = {
  garden: "bg-garden",
  studio: "bg-studio",
  vault: "bg-vault",
  writer: "bg-writer",
  gold: "bg-gold",
};

/** Glow radial mengikuti warna modul — token, ikut mode terang/gelap. */
const TONE_GLOW: Record<SavePopTone, string> = {
  garden: "var(--garden-soft)",
  studio: "var(--studio-soft)",
  vault: "var(--vault-soft)",
  writer: "var(--writer-soft)",
  gold: "var(--gold-soft)",
};

/** Tanda tangan field-notes per aksi — identitas Rutina, bukan noise. */
const KIND_SIGN: Record<SavePopKind, string> = {
  save: "tercatat rapi",
  delete: "bersih kembali",
  archive: "istirahat sejenak",
  restore: "kembali tumbuh",
  copy: "siap ditempel",
  download: "sudah di tanganmu",
  undo: "jeda dulu",
  leaf: "sudah disesuaikan",
  piala: "piala baru",
};

// ===== Ikon lencana yang digambar sendiri (garis putih, gaya catatan tangan) =====

type DrawProps = {
  d: string;
  delay?: number;
  duration?: number;
  strokeWidth?: number;
};

/** Garis yang "ditulis" — pathLength menyusul tangan, pasangan SaveButton. */
function DrawPath({ d, delay = 0.1, duration = 0.3, strokeWidth = 2.4 }: DrawProps) {
  return (
    <motion.path
      d={d}
      fill="none"
      stroke="white"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      initial={{ pathLength: 0, opacity: 0 }}
      animate={{ pathLength: 1, opacity: 1 }}
      transition={{ duration, delay, ease: [0.22, 1, 0.36, 1] }}
    />
  );
}

/** Bentuk daun terisi — digambar selayaknya coretan pena, opasitas bertingkat. */
function DrawLeaf({ d, delay = 0.2, fill = 0.85 }: { d: string; delay?: number; fill?: number }) {
  return (
    <motion.path
      d={d}
      fill="white"
      fillOpacity={fill}
      stroke="none"
      initial={{ opacity: 0, scale: 0.6 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.28, delay, ease: "easeOut" }}
      style={{ transformOrigin: "center" }}
    />
  );
}

/** Ikon per kind — semua digambar di viewBox 24, ukuran & waktu identik.
 *  Satu motion.svg pembungkus (pop spring, pasangan DrawnCheck) berisi garis
 *  yang ditulis berurutan; tanpa wrapper, <path> dirender di luar svg dan
 *  browser menolaknya (React: "tag <path> is unrecognized"). */
function StampIcon({ kind }: { kind: SavePopKind }) {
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
      {kind === "save" && <DrawPath d="M5 12.6l4.3 4.3L19 7.4" strokeWidth={2.6} />}
      {kind === "delete" && (
        <>
          <DrawPath d="M7.4 7.4l9.2 9.2" delay={0.1} strokeWidth={2.5} />
          <DrawPath d="M16.6 7.4l-9.2 9.2" delay={0.24} strokeWidth={2.5} />
        </>
      )}
      {kind === "archive" && (
        <>
          {/* tutup kotak */}
          <DrawPath d="M4.5 5.5h15v4h-15z" delay={0.1} />
          {/* badan kotak */}
          <DrawPath d="M5.5 9.5v9h13v-9" delay={0.24} />
          {/* celah tangan */}
          <DrawPath d="M10.3 13.2h3.4" delay={0.38} />
        </>
      )}
      {kind === "restore" && (
        <>
          {/* batang tunas */}
          <DrawPath d="M12 20.5v-7" delay={0.1} />
          {/* daun kiri */}
          <DrawLeaf
            d="M12 13.5C10.7 9.8 8 8 4.4 7.5c1.2 3.5 3.9 5.4 7.6 6z"
            delay={0.22}
            fill={0.9}
          />
          {/* daun kanan */}
          <DrawLeaf
            d="M12 13.5c1.2-3.1 3.6-4.6 6.8-5-1.2 2.8-3.5 4.4-6.8 5z"
            delay={0.34}
            fill={0.6}
          />
        </>
      )}
      {kind === "copy" && (
        <>
          {/* lembar belakang (sebagian) */}
          <DrawPath d="M8.5 8.5v-2a2 2 0 012-2h7a2 2 0 012 2v7a2 2 0 01-2 2h-2" delay={0.1} />
          {/* lembar depan */}
          <DrawPath
            d="M6.5 8.5h7a2 2 0 012 2v7a2 2 0 01-2 2h-7a2 2 0 01-2-2v-7a2 2 0 012-2z"
            delay={0.26}
          />
        </>
      )}
      {kind === "download" && (
        <>
          {/* batang panah */}
          <DrawPath d="M12 4.5v9" delay={0.1} />
          {/* kepala panah */}
          <DrawPath d="M8.8 10.6L12 13.8l3.2-3.2" delay={0.22} />
          {/* baki */}
          <DrawPath d="M5 15.5v3.5h14v-3.5" delay={0.34} />
        </>
      )}
      {kind === "undo" && (
        <>
          {/* kepala panah */}
          <DrawPath d="M7.5 4.5L4 8l3.5 3.5" delay={0.1} />
          {/* lekuk putar */}
          <DrawPath d="M4 8h10.5a4.75 4.75 0 010 9.5H8.5" delay={0.22} />
        </>
      )}
      {kind === "leaf" && (
        <>
          <DrawPath d="M5 19.5C8.5 13 13.5 8.5 19.5 6" delay={0.1} />
          <DrawLeaf d="M19.5 6c-4 .4-6.4 2-7.9 4.5 2.5-.5 5.4-1.4 7.9-4.5z" delay={0.22} fill={0.85} />
          <DrawLeaf d="M13.2 11.7c-3-.3-5 .7-6.3 2.5 2.3-.1 4.7-.7 6.3-2.5z" delay={0.34} fill={0.55} />
        </>
      )}
      {kind === "piala" && (
        <>
          {/* cawan piala */}
          <DrawPath d="M7 4.5h10v3.5a5 5 0 01-10 0z" delay={0.1} />
          {/* gagang kiri & kanan */}
          <DrawPath d="M7 5.5H4.6a2.4 2.4 0 002.5 3" delay={0.24} />
          <DrawPath d="M17 5.5h2.4a2.4 2.4 0 01-2.5 3" delay={0.24} />
          {/* gagang tengah */}
          <DrawPath d="M12 13.2v3" delay={0.38} />
          {/* alas */}
          <DrawPath d="M8.5 19.5h7" delay={0.5} />
        </>
      )}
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

          {/* Glow radial lembut mengikuti warna modul — token, ikut mode terang/gelap */}
          <motion.span
            aria-hidden="true"
            className="absolute h-72 w-72 rounded-full"
            style={{
              background: `radial-gradient(closest-side, ${TONE_GLOW[pop.tone]}, transparent)`,
            }}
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

            {/* Lencana ikon aksi + denyut cincin sekali */}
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
              <StampIcon kind={pop.kind} />
            </div>

            <p className="font-display text-[15px] font-bold leading-tight text-foreground">
              {pop.title}
            </p>
            {pop.sub && (
              <p className="text-xs leading-snug text-muted-foreground">{pop.sub}</p>
            )}

            {/* Tanda tangan field-notes: Caveat emas — identitas, bukan noise */}
            <span className="font-script text-lg leading-none text-gold">
              {KIND_SIGN[pop.kind]}
            </span>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}
