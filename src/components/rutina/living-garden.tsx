"use client";

import * as React from "react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

/**
 * LivingGarden — tanaman progres harian untuk hero Beranda.
 *
 * Bahasa visual: satu keluarga dengan `illustrations.tsx` (stroke 1.6–2.2px,
 * fill garden-soft, aksen gold, garis tanah putus-putus). Bedanya: ilustrasi ini
 * HIDUP dari data — tahap tanaman diturunkan dari rasio misi selesai hari ini
 * (done/total), bukan ornamen statis.
 *
 * Tahap (semua dari data aktual — dilarang progres palsu):
 *   0 benih     — 0 misi selesai (tanah + benih)
 *   1 tunas     — >0, rasio < 1/3
 *   2 tumbuh    — rasio 1/3..2/3 (batang + 4 daun)
 *   3 menjelang — rasio 2/3..<1 (cabang + kuncup)
 *   4 mekar     — semua misi selesai (bunga terbuka, pusat gold)
 *
 * Indikator progres terintegrasi: garis tanah putus-putus (trek) ditumbuhi
 * garis garden yang terisi sejauh rasio + titik gold penanda posisi. Angka
 * rasio sendiri dibawa teks di hero (message + figur editorial), svg ini
 * aria-hidden; makna progres untuk screen reader dibungkus role="progressbar"
 * oleh pemanggil (daily-focus-hero).
 *
 * Transisi tahap: motion.g scaleY+opacity dari titik tumbuh (transform-origin
 * fill-box bawah) — hormati prefers-reduced-motion via MotionConfig aplikasi.
 */

export function gardenStageOf(done: number, total: number): number {
  if (total <= 0 || done <= 0) return 0;
  if (done >= total) return 4;
  const ratio = done / total;
  if (ratio < 1 / 3) return 1;
  if (ratio < 2 / 3) return 2;
  return 3;
}

/** Label tahap untuk anotasi/aria (data nyata, dipakai pemanggil). */
export const GARDEN_STAGE_LABELS = ["Benih", "Tunas", "Tumbuh", "Menjelang Mekar", "Berbunga"] as const;

/* ============ Elemen tanaman (path eksplisit, gaya rumah) ============ */

function SoilMound() {
  return (
    <path
      d="M44 112 C49 103, 73 103, 78 112"
      stroke="var(--garden-deep)"
      strokeWidth="2.2"
      strokeLinecap="round"
      fill="none"
    />
  );
}

/** Kelopak bunga — diputar mengelilingi pusat (pola PressedFlower). */
function Petal({ cx, cy, deg }: { cx: number; cy: number; deg: number }) {
  return (
    <ellipse
      cx={cx}
      cy={cy - 9.5}
      rx="4.4"
      ry="7.2"
      transform={`rotate(${deg} ${cx} ${cy})`}
      fill="var(--garden-soft)"
      stroke="var(--garden)"
      strokeWidth="1.6"
      strokeLinejoin="round"
    />
  );
}

const PLANT_BY_STAGE: Record<number, React.ReactNode> = {
  /* 0 — benih: gundukan + benih miring + tunas mikro mengintip */
  0: (
    <g>
      <SoilMound />
      <ellipse
        cx="61"
        cy="107"
        rx="4"
        ry="5.2"
        transform="rotate(14 61 107)"
        fill="var(--garden-soft)"
        stroke="var(--garden)"
        strokeWidth="1.8"
      />
      <path d="M62.5 102.5 q1 -3.5 -0.5 -5.5" stroke="var(--garden-deep)" strokeWidth="1.6" strokeLinecap="round" opacity="0.75" />
    </g>
  ),
  /* 1 — tunas: batang pendek + sepasang daun + kulit benih di pangkal */
  1: (
    <g>
      <SoilMound />
      <path d="M56 111 q5 4 10 0" stroke="var(--garden-deep)" strokeWidth="1.5" strokeLinecap="round" fill="none" opacity="0.5" />
      <path d="M61 110 C61 101, 60.5 94, 61.5 86" stroke="var(--garden)" strokeWidth="2.2" strokeLinecap="round" fill="none" />
      <path
        d="M61 97 C54 95, 49.5 90, 51 84.5 C56.5 86, 60 90.5, 61 97 Z"
        fill="var(--garden-soft)"
        stroke="var(--garden)"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      <path
        d="M61.5 92 C67 90, 71 85.5, 69.6 81 C64.8 82.5, 62 86.5, 61.5 92 Z"
        fill="var(--garden-soft)"
        stroke="var(--garden)"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
    </g>
  ),
  /* 2 — tumbuh: batang tinggi + dua pasang daun */
  2: (
    <g>
      <SoilMound />
      <path d="M61 110 C61 96, 60 82, 62.5 68" stroke="var(--garden)" strokeWidth="2.2" strokeLinecap="round" fill="none" />
      <path
        d="M61 96 C53 94, 47.5 88.5, 49.5 82 C56 83.5, 59.5 89, 61 96 Z"
        fill="var(--garden-soft)"
        stroke="var(--garden)"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path
        d="M61 94 C68 92, 73 87, 71.5 81 C65.5 82.5, 62.5 88, 61 94 Z"
        fill="var(--garden-soft)"
        stroke="var(--garden)"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path
        d="M62 80 C56 78, 52 74, 53.5 69.5 C58 71, 60.5 75, 62 80 Z"
        fill="var(--garden-soft)"
        stroke="var(--garden)"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M62 77 C67 75.5, 70.5 72, 69.2 68 C64.8 69.3, 62.5 73, 62 77 Z"
        fill="var(--garden-soft)"
        stroke="var(--garden)"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </g>
  ),
  /* 3 — menjelang mekar: batang + dua cabang + kuncup di puncak */
  3: (
    <g>
      <SoilMound />
      <path d="M61 110 C61 94, 60 78, 62 58" stroke="var(--garden)" strokeWidth="2.2" strokeLinecap="round" fill="none" />
      <path d="M61.8 76 C57 72, 53.5 66, 53 60" stroke="var(--garden)" strokeWidth="1.8" strokeLinecap="round" fill="none" />
      <path d="M61.8 68 C66 64, 69 59, 69.5 53" stroke="var(--garden)" strokeWidth="1.8" strokeLinecap="round" fill="none" />
      {/* daun batang bawah */}
      <path
        d="M61 96 C53 94, 47.5 88.5, 49.5 82 C56 83.5, 59.5 89, 61 96 Z"
        fill="var(--garden-soft)"
        stroke="var(--garden)"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path
        d="M61 94 C68 92, 73 87, 71.5 81 C65.5 82.5, 62.5 88, 61 94 Z"
        fill="var(--garden-soft)"
        stroke="var(--garden)"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      {/* daun cabang kiri */}
      <path
        d="M58 72 C52.5 71.5, 48.5 68, 48.5 63.5 C53.5 64.5, 56.5 68, 58 72 Z"
        fill="var(--garden-soft)"
        stroke="var(--garden)"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      {/* daun cabang kanan */}
      <path
        d="M65.5 63 C70.5 62, 74 58.5, 73.5 54.5 C69 56, 66.5 59.5, 65.5 63 Z"
        fill="var(--garden-soft)"
        stroke="var(--garden)"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      {/* kuncup */}
      <path
        d="M62 52 C57.5 47, 58 40, 62.5 36.5 C67 40, 66.5 47, 62 52 Z"
        fill="var(--garden-soft)"
        stroke="var(--garden)"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path d="M62 52 v-3" stroke="var(--garden-deep)" strokeWidth="1.5" strokeLinecap="round" opacity="0.6" />
    </g>
  ),
  /* 4 — berbunga: kelopak terbuka (garden) + pusat gold + bunga kecil di cabang */
  4: (
    <g>
      <SoilMound />
      <path d="M61 110 C61 94, 60 78, 62 58" stroke="var(--garden)" strokeWidth="2.2" strokeLinecap="round" fill="none" />
      <path d="M61.8 76 C57 72, 53.5 66, 53 60" stroke="var(--garden)" strokeWidth="1.8" strokeLinecap="round" fill="none" />
      <path d="M61.8 68 C66 64, 69 59, 69.5 53" stroke="var(--garden)" strokeWidth="1.8" strokeLinecap="round" fill="none" />
      {/* daun batang bawah */}
      <path
        d="M61 96 C53 94, 47.5 88.5, 49.5 82 C56 83.5, 59.5 89, 61 96 Z"
        fill="var(--garden-soft)"
        stroke="var(--garden)"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path
        d="M61 94 C68 92, 73 87, 71.5 81 C65.5 82.5, 62.5 88, 61 94 Z"
        fill="var(--garden-soft)"
        stroke="var(--garden)"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      {/* daun cabang */}
      <path
        d="M58 72 C52.5 71.5, 48.5 68, 48.5 63.5 C53.5 64.5, 56.5 68, 58 72 Z"
        fill="var(--garden-soft)"
        stroke="var(--garden)"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M65.5 63 C70.5 62, 74 58.5, 73.5 54.5 C69 56, 66.5 59.5, 65.5 63 Z"
        fill="var(--garden-soft)"
        stroke="var(--garden)"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      {/* bunga utama terbuka */}
      {[0, 72, 144, 216, 288].map((deg) => (
        <Petal key={deg} cx={62} cy={40} deg={deg} />
      ))}
      <circle cx="62" cy="40" r="4.6" fill="var(--gold)" stroke="var(--gold-deep)" strokeWidth="1.4" />
      {/* bunga kecil di ujung cabang kanan (capaian penuh) */}
      {[0, 120, 240].map((deg) => (
        <Petal key={deg} cx={69.5} cy={50} deg={deg} />
      ))}
      <circle cx="69.5" cy="50" r="2.2" fill="var(--gold)" stroke="var(--gold-deep)" strokeWidth="1" />
    </g>
  ),
};

export function LivingGarden({
  done,
  total,
  className,
}: {
  done: number;
  total: number;
  className?: string;
}) {
  const stage = gardenStageOf(done, total);
  const ratio = total > 0 ? Math.min(1, Math.max(0, done / total)) : 0;
  // Trek tanah: 20..100 (80 unit) — garis progres menumpang trek.
  const trackX1 = 20;
  const trackX2 = 100;
  const tipX = trackX1 + (trackX2 - trackX1) * ratio;
  const showProgressLine = ratio > 0;

  return (
    <svg
      viewBox="0 0 120 120"
      fill="none"
      aria-hidden="true"
      data-visual="living-garden"
      className={cn("block h-auto w-full", className)}
      /* Semantik progres dibawa pemanggil (role progressbar + teks angka);
         svg murni dekoratif agar screen reader tidak membaca dua kali. */
    >
      {/* Trek tanah putus-putus — identitas bersama illustrations.tsx */}
      <path
        d={`M${trackX1} 112 H${trackX2}`}
        stroke="var(--border)"
        strokeWidth="2"
        strokeLinecap="round"
        strokeDasharray="0.5 6"
      />
      {/* Garis progres terintegrasi: sejauh rasio misi selesai */}
      {showProgressLine && (
        <path
          d={`M${trackX1} 112 H${tipX}`}
          stroke="var(--garden)"
          strokeWidth="2.5"
          strokeLinecap="round"
          opacity="0.9"
        />
      )}
      {/* Titik gold penanda posisi hari ini */}
      {ratio > 0 && <circle cx={tipX} cy="112" r="2.6" fill="var(--gold)" />}

      {/* Tanaman — remount per tahap memberi animasi tumbuh saat data berubah */}
      <motion.g
        key={stage}
        initial={{ opacity: 0, scaleY: 0.92 }}
        animate={{ opacity: 1, scaleY: 1 }}
        transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
        style={{ transformBox: "fill-box", transformOrigin: "50% 100%" }}
      >
        {PLANT_BY_STAGE[stage]}
      </motion.g>

      {/* Butir embun kecil — hadir sejak tahap tunas */}
      {stage >= 1 && (
        <g stroke="var(--studio)" strokeWidth="1.4" opacity="0.5">
          <circle cx="38" cy="98" r="1.8" />
          <circle cx="86" cy="92" r="1.4" />
        </g>
      )}
    </svg>
  );
}
