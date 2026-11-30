"use client";

/**
 * SaveButton — tombol simpan dengan tiga keadaan animasi (idle → saving →
 * success) menggantikan spinner Loader2 dasar:
 *
 * - saving: cincin berputar + sapuan shimmer halus di permukaan tombol.
 * - success: lingkaran muncul dengan pegas, centang tergambar sendiri
 *   (path draw ala sketsa field-notes), denyut cincin sekali, label "Tersimpan".
 * - prefers-reduced-motion: semua gerakan hias dimatikan — hanya crossfade.
 *
 * useSaveFlow: hook pendamping — setelah mutasi sukses, tahan keadaan
 * `success` ~1,1 detik (agar animasi terlihat) lalu jalankan onDone
 * (menutup lembar/drawer). Timer dibersihkan saat unmount.
 */

import * as React from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";

export type SaveState = "idle" | "saving" | "success";

/** Cincin berputar tanpa dependensi Loader2 — arc 270° ala iOS. */
function SpinRing({ className }: { className?: string }) {
  const reduced = !!useReducedMotion();
  return (
    <motion.span
      aria-hidden="true"
      className={cn("inline-flex", className)}
      animate={reduced ? undefined : { rotate: 360 }}
      transition={{ repeat: Infinity, duration: 0.85, ease: "linear" }}
    >
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
        <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.25" strokeWidth="2.5" />
        <path
          d="M12 3a9 9 0 0 1 9 9"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
      </svg>
    </motion.span>
  );
}

/** Centang tergambar sendiri — ujung membulat, gaya sketsa halus. */
function DrawnCheck({ reduced }: { reduced: boolean }) {
  return (
    <motion.svg
      aria-hidden="true"
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      initial={reduced ? { scale: 1, opacity: 1 } : { scale: 0.5, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ type: "spring", stiffness: 500, damping: 26 }}
    >
      <motion.path
        d="M5 12.6l4.3 4.3L19 7.4"
        stroke="currentColor"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={reduced ? { pathLength: 1 } : { pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.32, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
      />
    </motion.svg>
  );
}

export function SaveButton({
  state,
  label,
  savingLabel = "Menyimpan…",
  successLabel = "Tersimpan",
  icon,
  onClick,
  disabled,
  type = "button",
  className,
  ariaLabel,
}: {
  state: SaveState;
  label: string;
  savingLabel?: string;
  successLabel?: string;
  /** Ikon pada keadaan idle (Plus, PenLine, dsb). */
  icon?: React.ReactNode;
  onClick?: (e: React.MouseEvent<HTMLButtonElement>) => void;
  disabled?: boolean;
  type?: "button" | "submit";
  /** Kelas warna tombol (bg-*, text-*) + ukuran min-height. */
  className?: string;
  ariaLabel?: string;
}) {
  const reduced = !!useReducedMotion();
  const busy = state !== "idle";

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled || busy}
      aria-label={ariaLabel}
      aria-live="polite"
      data-state={state}
      className={cn(
        "press relative flex w-full items-center justify-center gap-2 overflow-hidden rounded-xl text-sm font-bold disabled:cursor-not-allowed",
        className
      )}
    >
      {/* Sapuan shimmer saat menyimpan (dilewati bila reduced-motion) */}
      {state === "saving" && !reduced && (
        <motion.span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-white/25 to-transparent"
          initial={{ x: "-140%" }}
          animate={{ x: "340%" }}
          transition={{ repeat: Infinity, duration: 1.35, ease: "easeInOut", repeatDelay: 0.35 }}
        />
      )}

      <AnimatePresence mode="popLayout" initial={false}>
        {state === "success" ? (
          <motion.span
            key="success"
            className="relative inline-flex items-center gap-2"
            initial={reduced ? { opacity: 1 } : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18 }}
          >
            {/* Denyut cincin sekali di sekeliling centang */}
            {!reduced && (
              <motion.span
                aria-hidden="true"
                className="absolute left-1/2 top-1/2 h-8 w-8 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-current"
                initial={{ scale: 0.6, opacity: 0.55 }}
                animate={{ scale: 1.5, opacity: 0 }}
                transition={{ duration: 0.7, ease: "easeOut" }}
              />
            )}
            <span className="inline-flex">
              <DrawnCheck reduced={reduced} />
            </span>
            {successLabel}
          </motion.span>
        ) : state === "saving" ? (
          <motion.span
            key="saving"
            className="inline-flex items-center gap-2"
            initial={reduced ? { opacity: 1 } : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.16 }}
          >
            <SpinRing />
            {savingLabel}
          </motion.span>
        ) : (
          <motion.span
            key="idle"
            className="inline-flex items-center gap-2"
            initial={{ opacity: 0, y: reduced ? 0 : 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: reduced ? 0 : -6 }}
            transition={{ duration: 0.16 }}
          >
            {icon}
            {label}
          </motion.span>
        )}
      </AnimatePresence>
    </button>
  );
}

/**
 * Tahan keadaan "success" sesaat setelah simpan sukses, lalu jalankan
 * onDone (umumnya menutup sheet + mereset form). Pemanggilan complete()
 * dua kali (guard dobel-submit) aman: timer di-reset.
 */
export function useSaveFlow(onDone: () => void, delayMs = 1100) {
  const [saved, setSaved] = React.useState(false);
  const timerRef = React.useRef<number | null>(null);
  const onDoneRef = React.useRef(onDone);

  // Ref hanya ditulis dalam effect — tidak selama render (react-hooks/refs).
  React.useEffect(() => {
    onDoneRef.current = onDone;
  }, [onDone]);

  React.useEffect(
    () => () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    },
    []
  );

  const complete = React.useCallback(() => {
    setSaved(true);
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      setSaved(false);
      onDoneRef.current();
    }, delayMs);
  }, [delayMs]);

  return { saved, complete };
}
