"use client";

/**
 * Pengumum piala baru — satu gerbang agar SavePop "piala" + burst hanya
 * tampil SEKALI per piala per sesi, apa pun layar yang menerima payload
 * dengan `newlyUnlocked` (Beranda dan Statistik sama-sama membawa field itu;
 * tanpa dedup, membuka Statistik setelah Beranda memunculkan stempel dobel).
 */
import { celebrate } from "@/components/rutina/save-pop";
import { burstCelebration } from "@/components/rutina/celebrate-burst";

const shown = new Set<string>();

export function announceNewTrophies(
  items?: { key: string; title: string; description: string; icon: string }[] | null
): number {
  if (!items || items.length === 0) return 0;
  let count = 0;
  for (const t of items) {
    if (shown.has(t.key)) continue;
    shown.add(t.key);
    celebrate({ kind: "piala", title: t.title, sub: t.description, tone: "gold" });
    void burstCelebration();
    count++;
  }
  return count;
}
