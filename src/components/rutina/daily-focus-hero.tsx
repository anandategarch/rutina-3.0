"use client";

import * as React from "react";
import { ChevronRight, MoonStar, NotebookText, Plus } from "lucide-react";
import { RingStat } from "@/components/rutina/charts";
import { IlloSproutMission } from "@/components/rutina/illustrations";
import { habitColor, habitIcon } from "@/components/rutina/habit-icons";
import { formatDayMonth } from "@/lib/rutina/format";
import { cn } from "@/lib/utils";
import type { Habit } from "@/types/rutina";

/**
 * Daily Focus Hero — tile full-width (col-span-2) di puncak papan Bento Beranda.
 * Menggantikan tile ring 1 kolom × 3 baris: satu tempat untuk memahami kondisi
 * hari ini (progres misi, misi berikutnya, langkah lanjutan) dalam 2–3 detik.
 *
 * State (turunan dari data aktual — TANPA angka palsu saat data belum ada):
 *   empty      → belum ada misi terjadwal (agenda kosong — TIDAK berarti
 *                pengguna belum punya kebiasaan; agenda disaring jadwal hari
 *                ini, jadi copy tidak mengklaim "kebiasaan pertama")
 *   idle       → misi ada, belum satu pun selesai ("Hari baru…")
 *   in-progress→ sebagian selesai ("X dari Y misi sudah selesai.")
 *   completed  → semua selesai ("Semua misi hari ini sudah selesai.")
 *                Sub-state ritual Tutup Hari yang SUDAH ditutup (closed)
 *                tidak lagi menawarkan aksi "Tutup Hari" — hari selesai itu
 *                nyata, bukan tugas yang menggantung.
 *
 * Desain (Field Notes — Operate):
 *  - "Fokus Hari Ini" adalah HEADING, bukan eyebrow/kicker di atas heading
 *    (craft floor: ban absolut). Stempel tanggal kecil di kanan = anotasi
 *    editorial, bukan label hirarki.
 *  - Ring memakai RingStat existing (garden); ilustrasi line-art hanya untuk
 *    state empty (memahami konteks, bukan dekorasi).
 *  - CTA per state mengarah ke alur yang SUDAH ada: sheet tambah kebiasaan,
 *    scroll ke Agenda Hari Ini, scroll ke ritual Tutup Hari, atau layar Jurnal.
 *  - Momen dekoratif Beranda tetap tunggal (selotip washi di kartu agenda) —
 *    hero tidak menambah animasi; entrance memakai .rise-in yang di-guard
 *    prefers-reduced-motion.
 */

export interface NextMissionInfo {
  habit: Habit;
  /** Label kelompok waktu misi ("Pagi", "Siang", "Malam", "Kapan saja"). */
  timeLabel: string;
}

interface DailyFocusHeroProps {
  today: string;
  /** Misi selesai hari ini (dihitung dari log aktual, bukan estimasi). */
  done: number;
  /** Total misi terjadwal hari ini. */
  total: number;
  /** Misi berikutnya yang belum selesai (null bila tidak ada / semua selesai). */
  nextMission: NextMissionInfo | null;
  /** Kartu ritual Tutup Hari tersedia di Beranda (payload dayClose). */
  dayCloseAvailable: boolean;
  /** Ritual Tutup Hari HARI INI sudah ditutup (dayClose.closed) — hari
   *  selesai adalah fakta, bukan tugas; hero tidak menawarkan aksi yang
   *  seolah-olah belum dilakukan (temuan audit PR#4-D). */
  dayCloseClosed: boolean;
  onAddHabit: () => void;
  onGoAgenda: () => void;
  onGoDayClose: () => void;
  onGoJournal: () => void;
}

export function DailyFocusHero({
  today,
  done,
  total,
  nextMission,
  dayCloseAvailable,
  dayCloseClosed,
  onAddHabit,
  onGoAgenda,
  onGoDayClose,
  onGoJournal,
}: DailyFocusHeroProps) {
  const state: "empty" | "idle" | "in-progress" | "completed" =
    total === 0 ? "empty" : done === 0 ? "idle" : done < total ? "in-progress" : "completed";

  // Kartu Tutup Hari ada DAN belum ditutup → baru wajar menawarkan ritual.
  const dayClosePending = dayCloseAvailable && !dayCloseClosed;

  const remaining = Math.max(0, total - done);

  const message =
    state === "empty"
      ? "Belum ada misi terjadwal hari ini."
      : state === "idle"
        ? "Hari baru, mulai satu langkah kecil."
        : state === "in-progress"
          ? `${done} dari ${total} misi sudah selesai.`
          : "Semua misi hari ini sudah selesai.";

  const subMessage =
    state === "empty"
      ? "Tambah kebiasaan baru, atau atur jadwal di Taman."
      : state === "idle"
        ? `${total} misi menanti hari ini.`
        : state === "in-progress"
          ? `Tinggal ${remaining} misi lagi.`
          : dayCloseClosed
            ? "Hari ini sudah ditutup. Selamat beristirahat."
            : dayCloseAvailable
              ? "Lanjutkan ritual Tutup Hari sebelum beristirahat."
              : "Hari ini tuntas. Catat refleksimu di Jurnal.";

  // Ikon misi berikutnya via React.createElement (pola yang sama dengan
  // AgendaRow di home-screen) — komponen ikon dipetakan dari katalog, bukan
  // didefinisikan saat render (react-hooks/static-components).
  const nextColor = nextMission ? habitColor(nextMission.habit.color) : null;
  const nextIconEl =
    nextMission && nextColor
      ? React.createElement(habitIcon(nextMission.habit.icon), {
          className: cn("h-4 w-4", nextColor.deep),
          "aria-hidden": true,
        })
      : null;

  return (
    <section
      aria-label="Fokus hari ini"
      className="rise-in col-span-2 bento-tile bg-card rounded-xl border border-border/70 shadow-soft p-4 flex flex-col gap-3"
    >
      {/* Kepala tile: heading nyata + stempel tanggal editorial (format pendek;
          tanggal lengkap tetap di header sapaan tepat di atasnya). */}
      <div className="flex items-baseline justify-between gap-2">
        {/* Marker data-audit-full-label: label hero ikut regresi text-clipping
            (8 viewport × light/dark) — temuan audit PR#4-F. */}
        <h2
          data-audit-full-label="hero-title"
          className="min-w-0 break-words font-display text-base font-bold leading-tight"
        >
          Fokus Hari Ini
        </h2>
        <span
          data-audit-full-label="hero-date"
          className="shrink-0 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground tabular"
        >
          {formatDayMonth(today)}
        </span>
      </div>

      {/* Jarak ring→informasi memakai token resmi 16px (phi-informed: zona
          visual + jarak vs kolom informasi mendekati proporsi mayor/minor
          tanpa memaksakan rasio — ring 88px tetap, keterbacaan diutamakan;
          lihat docs/DESIGN.md §4d). */}
      <div className="flex items-center gap-4">
        {state === "empty" ? (
          <div className="shrink-0 w-[88px] grid place-items-center" aria-hidden="true">
            <IlloSproutMission className="w-[88px] h-auto" />
          </div>
        ) : (
          <RingStat
            progress={total > 0 ? done / total : 0}
            value={`${done}/${total}`}
            caption="misi"
            size={88}
            stroke={9}
            color="var(--garden)"
          />
        )}

        <div className="min-w-0 flex-1">
          {/* Pesan kontekstual — selalu berasal dari kondisi aktual payload. */}
          <p data-audit-full-label="hero-message" className="text-sm font-bold leading-snug break-words">{message}</p>
          <p data-audit-full-label="hero-submessage" className="text-xs text-muted-foreground mt-0.5 leading-snug break-words">{subMessage}</p>

          {/* Misi berikutnya (state idle / in-progress): chip bisa diketuk →
              ekspansi daftar + langsung ke BARIS misi di Agenda Hari Ini
              (temuan PR#4-C: misi berikutnya bisa berada di luar preview
              kuota 6 item, jadi scroll ke puncak daftar tidak cukup). */}
          {(state === "idle" || state === "in-progress") && nextMission && nextIconEl && nextColor && (
            <button
              onClick={onGoAgenda}
              aria-label={`Menuju misi ${nextMission.habit.name} (${nextMission.timeLabel}) di Agenda Hari Ini`}
              className="press mt-2 flex min-h-[44px] w-full items-center gap-2 rounded-lg bg-secondary/60 px-2.5 py-1.5 text-left transition-colors hover:bg-secondary"
            >
              <span
                className={cn("h-8 w-8 shrink-0 rounded-lg flex items-center justify-center", nextColor.soft)}
                aria-hidden="true"
              >
                {nextIconEl}
              </span>
              <span className="min-w-0 flex-1">
                <span data-audit-full-label="hero-next-mission" className="block text-xs font-bold leading-tight break-words">{nextMission.habit.name}</span>
                <span className="block text-[11px] text-muted-foreground leading-snug">
                  {/* Dua kelompok kata nowrap → pemenggalan baris jatuh di
                      pemisah ("Kapan saja ·" / "misi berikutnya"), tidak
                      menyisakan satu kata yatim di baris kedua. */}
                  <span className="whitespace-nowrap">{nextMission.timeLabel}</span>
                  {" · "}
                  <span className="whitespace-nowrap">misi berikutnya</span>
                </span>
              </span>
              <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            </button>
          )}

          {/* CTA utama state empty / completed — pill garden (satu warna aksi). */}
          {state === "empty" && (
            <button
              onClick={onAddHabit}
              className="press mt-2 inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-garden px-4 text-sm font-bold text-white"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Tambah Kebiasaan
            </button>
          )}
          {state === "completed" && (
            <button
              onClick={dayClosePending ? onGoDayClose : onGoJournal}
              className="press mt-2 inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-garden px-4 text-sm font-bold text-white"
            >
              {dayClosePending ? (
                <MoonStar className="h-4 w-4" aria-hidden="true" />
              ) : (
                <NotebookText className="h-4 w-4" aria-hidden="true" />
              )}
              {dayClosePending ? "Tutup Hari" : "Buka Jurnal"}
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
