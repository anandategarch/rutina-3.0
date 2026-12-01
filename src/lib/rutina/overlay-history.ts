"use client";

import * as React from "react";

/**
 * Koordinator Back untuk SEMUA overlay (drawer, sheet, dialog) — audit P3
 * temuan 9/10: "perluas sistem Back untuk semua drawer dan dialog" +
 * "uji nested overlay seperti konfirmasi di atas sheet".
 *
 * Prinsip:
 * - Setiap overlay yang terbuka mendaftar sebagai LAYER pada tumpukan global
 *   (urutan = urutan buka). Tombol Back browser → popstate → layer TERATAS
 *   ditutup lebih dulu — konfirmasi di atas sheet ditutup tanpa menutup
 *   sheet-nya (nested overlay).
 * - Setiap grup berbagi SATU entri history: grup "aliran aksi cepat" (hub →
 *   sheet aksi) bertukar anggota dalam satu commit React — entri diadopsi,
 *   bukan dibuang-buat ulang (mencegah race history.back() vs pushState
 *   dalam satu commit).
 * - Layer tanpa grup (drawer/dialog lokal layar, konfirmasi bersarang dalam
 *   sheet) memiliki entri sendiri — back pertama menutup yang paling atas.
 *
 * Siklus entri per grup:
 * - anggota pertama grup terbuka → history.pushState({ rutinaLayer: id })
 * - layer ditutup VIA UI (X / geser / Esc / Batal) → antrean konsumsi
 *   memanggil history.back() + supresi popstate-nya (entri dibersihkan
 *   sinkron — tanpa langkah back mati).
 * - layer ditutup VIA TOMBOL BACK → entri sudah dikonsumsi browser; penanda
 *   popClosed membuat antrean melewatinya.
 * - antrean konsumsi diserialisasi (jeda 50ms per item): dua layer yang
 *   ditutup dalam satu commit (mis. "Buang" pada konfirmasi + sheet induk)
 *   dikonsumsi satu per satu setelah popstate sebelumnya mendarat —
 *   identitas entri diverifikasi terhadap history.state sebelum back().
 */

/** Grup bersama aliran aksi cepat: hub ↔ sheet aksi ↔ pencarian. */
export const QUICK_ACTION_GROUP = "quickaction";

interface GroupState {
  /** Jumlah layer grup yang sedang terbuka. */
  layers: number;
  /** Entri history milik grup (null = tidak punya entri hidup). */
  entryId: number | null;
}

interface Layer {
  close: () => void;
  group: string;
}

const stack: Layer[] = [];
const groups = new Map<string, GroupState>();

let entrySeq = 0;
let suppress = 0;
/** Grup yang entry-nya baru saja dikonsumsi oleh popstate (tombol Back). */
let popClosedGroup: string | null = null;

// Antrean konsumsi entri (ditutup via UI) — diproses bersambung.
const consumeQueue: string[] = [];
let consumeScheduled = false;

function groupState(group: string): GroupState {
  let g = groups.get(group);
  if (!g) {
    g = { layers: 0, entryId: null };
    groups.set(group, g);
  }
  return g;
}

function openLayer(layer: Layer) {
  const g = groupState(layer.group);
  g.layers++;
  stack.push(layer);
  // Grup baru mendapat entri baru; anggota pengganti (transisi hub → sheet
  // dalam satu commit) mengadopsi entri yang masih hidup.
  if (g.layers === 1 && g.entryId === null) {
    g.entryId = ++entrySeq;
    history.pushState({ rutinaLayer: g.entryId }, "");
  }
}

function closeLayer(layer: Layer) {
  const idx = stack.lastIndexOf(layer);
  if (idx >= 0) stack.splice(idx, 1);
  const g = groupState(layer.group);
  g.layers = Math.max(0, g.layers - 1);
  if (g.layers === 0) scheduleConsume(layer.group);
}

function scheduleConsume(group: string) {
  consumeQueue.push(group);
  if (consumeScheduled) return;
  consumeScheduled = true;
  window.setTimeout(processConsumeQueue, 0);
}

function processConsumeQueue() {
  const group = consumeQueue.shift();
  if (group === undefined) {
    consumeScheduled = false;
    return;
  }
  const g = groups.get(group);
  // Grup dibuka kembali sebelum antrean sempat diproses → entri diadopsi.
  if (g && g.layers === 0 && g.entryId !== null) {
    if (popClosedGroup === group) {
      // Ditutup oleh tombol Back — browser sudah mengonsumsi entri ini.
      popClosedGroup = null;
      g.entryId = null;
    } else {
      const st = history.state as { rutinaLayer?: number } | null;
      if (st && st.rutinaLayer === g.entryId) {
        // Ditutup via UI — konsumsi entri sendiri; popstate-nya disupresi
        // agar tidak memicu penutupan layer lain.
        suppress++;
        history.back();
      }
      // State ≠ entri (mis. navigasi halaman terjadi lebih dulu) → entri
      // mati; dibiarkan tanpa back() supaya tidak membuang entri orang lain.
      g.entryId = null;
    }
  }
  // Grup anonim kosong dibuang dari peta (id unik per mount — tanpa ini
  // peta tumbuh tanpa batas pada daftar baris yang banyak dialognya).
  if (g && g.layers === 0 && g.entryId === null) groups.delete(group);
  // Serialisasi: beri waktu popstate dari back() sebelumnya mendarat.
  window.setTimeout(processConsumeQueue, 50);
}

if (typeof window !== "undefined") {
  window.addEventListener("popstate", () => {
    if (suppress > 0) {
      suppress--;
      return;
    }
    // Tutup layer teratas (paling baru terbuka) — konfirmasi bersarang
    // menutup lebih dulu daripada sheet induknya.
    const top = stack[stack.length - 1];
    if (top) {
      popClosedGroup = top.group;
      top.close();
    }
  });
}

/**
 * Pasang pada komponen overlay: saat `open` benar, layer terdaftar dan tombol
 * Back menutupnya (lapisan teratas lebih dulu). `close` harus menutup overlay
 * TANPA dialog perantara (untuk lembar dengan dirty-guard, tutup paksa —
 * perlindungan input tetap berjalan lewat UI geser/X/Esc).
 *
 * `group` opsional: beberapa overlay yang saling menggantikan dalam satu
 * commit (hub → sheet aksi cepat) berbagi satu entri history.
 */
export function useOverlayHistory(open: boolean, close: () => void, group?: string): void {
  const closeRef = React.useRef(close);
  closeRef.current = close;
  // useState-initializer: id grup stabil per mount (anonim unik per instance
  // — hook dipasang pada banyak baris daftar, id tidak boleh tabrakan).
  const [groupId] = React.useState(() => group ?? `anon-${++entrySeq}`);
  React.useEffect(() => {
    if (!open) return;
    const layer: Layer = {
      close: () => closeRef.current(),
      group: groupId,
    };
    openLayer(layer);
    return () => closeLayer(layer);
  }, [open, groupId]);
}
