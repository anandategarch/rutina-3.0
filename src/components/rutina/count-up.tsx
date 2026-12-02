"use client";

/**
 * CountUp — angka kunci yang "hidup": nilai berhitung naik-turun halus saat
 * data berubah (masuk layar, refetch, aksi pengguna), bukan berkedip statis.
 *
 * Cara kerja: animate() framer-motion menginterpolasi angka pada rAF dan
 * menulis teks langsung ke DOM (tanpa re-render React per frame) — murah dan
 * aman untuk semua angka besar. Server render tetap menampilkan nilai final,
 * jadi tidak ada hydration mismatch dan pembaca layar selalu dapat angka
 * benar sejak awal (aria-label diperbarui dari nilai final).
 *
 * Disiplin: hanya dipakai pada FIGUR UTAMA layar (streak, XP, saldo) —
 * angka sekunder tetap statis agar halaman tidak ramai (docs/DESIGN.md:
 * satu focal point per layar). prefers-reduced-motion → langsung nilai final.
 */

import * as React from "react";
import { animate, useReducedMotion } from "framer-motion";

type CountUpProps = {
  value: number;
  /** Formatter per frame (mis. formatRupiah / toLocaleString) — terima float, bulatkan sendiri. */
  format?: (v: number) => string;
  duration?: number;
  className?: string;
  ariaLabel?: string;
};

const defaultFormat = (v: number) => Math.round(v).toLocaleString("id-ID");

export function CountUp({ value, format = defaultFormat, duration = 0.85, className, ariaLabel }: CountUpProps) {
  const ref = React.useRef<HTMLSpanElement>(null);
  const prev = React.useRef(value);
  const reduced = !!useReducedMotion();

  React.useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const from = prev.current;
    prev.current = value;
    // Angka sama / nilai baru negatif-berpindah-jauh / reduce motion → tulis final.
    if (reduced || from === value || !Number.isFinite(value)) {
      el.textContent = format(value);
      return;
    }
    const controls = animate(from, value, {
      duration,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (v) => {
        el.textContent = format(v);
      },
    });
    return () => controls.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, reduced]);

  return (
    // TANPA aria-live (pun atribut "off"): Radix `hideOthers` mengecualikan
    // SEMUA elemen ber-atribut [aria-live] — termasuk aria-live="off" — dari
    // penyembunyian modal; satu span seperti itu membuat seluruh cabang leluhur
    // (app-root) lolos aria-hidden dan konten di belakang drawer/dialog tetap
    // "hidup" bagi pembaca layar. Nilai final selalu ada di teks awal, jadi
    // pengumuman eksplisit tidak diperlukan.
    <span ref={ref} className={className} aria-label={ariaLabel ?? undefined}>
      {format(value)}
    </span>
  );
}
