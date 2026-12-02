"use client";

import * as React from "react";
import { useRutinaStore, type RutinaPage } from "@/store/rutina";
import { haptic } from "@/lib/rutina/haptics";

/**
 * Pintasan keyboard global (desktop, keyboard-first):
 *
 * - Ctrl/Cmd+K → Palet Perintah
 * - ?          → dialog daftar pintasan
 * - n          → Tindakan Cepat (hub)
 * - g lalu <huruf> → lompat layar (h Beranda, b Bugar, u Keuangan, k Kebiasaan,
 *   j Jurnal, s Statistik, p Profil) — pola "go-to" ala Gmail/Linear, jendela
 *   1,2 dtk antar dua ketukan.
 *
 * Guard: pintasan huruf/matikan TIDAK aktif saat sedang mengetik (input/
 * textarea/contenteditable) dan saat overlay apa pun terbuka (sheet, hub,
 * pencarian, palet) — biar Radix menangani Esc dan user tidak "kehilangan"
 * ketikan. Ctrl/Cmd+K juga dilewati saat overlay terbuka supaya tidak bertumpuk.
 */
export function useGlobalShortcuts() {
  React.useEffect(() => {
    let pendingG = 0;

    const GO_PAGE: Record<string, RutinaPage> = {
      h: "home",
      b: "fitness",
      u: "finance",
      k: "habits",
      j: "journal",
      s: "stats",
      p: "profile",
    };

    const isTypingTarget = (el: EventTarget | null): boolean => {
      if (!(el instanceof HTMLElement)) return false;
      return (
        el.tagName === "INPUT" ||
        el.tagName === "TEXTAREA" ||
        el.tagName === "SELECT" ||
        el.isContentEditable
      );
    };

    const overlayOpen = (): boolean => {
      const s = useRutinaStore.getState();
      return (
        s.paletteOpen ||
        s.shortcutsOpen ||
        s.quickAction !== null ||
        s.hubOpen ||
        s.searchOpen ||
        // Dialog/drawer lokal di layar (edit, konfirmasi, detail) memakai
        // Radix/Vaul — keduanya menandai elemen terbuka dengan data-state.
        document.querySelector('[data-state="open"]') !== null
      );
    };

    const onKey = (e: KeyboardEvent) => {
      const key = e.key;

      // Palet perintah — kombinasi modifier, aktif bahkan saat fokus di input
      // (itu justru pola profesional), tetapi tidak saat overlay lain terbuka.
      if ((e.metaKey || e.ctrlKey) && key.toLowerCase() === "k") {
        if (overlayOpen()) return;
        e.preventDefault();
        haptic("light");
        useRutinaStore.getState().setPaletteOpen(true);
        return;
      }

      // Sisanya: tombol tunggal tanpa modifier — tidak boleh menembak saat
      // mengetik atau saat modifier ditekan (mis. Ctrl+S browser).
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (isTypingTarget(e.target)) return;
      if (overlayOpen()) return;

      if (key === "?") {
        e.preventDefault();
        useRutinaStore.getState().setShortcutsOpen(true);
        return;
      }

      if (key === "n") {
        e.preventDefault();
        haptic("light");
        useRutinaStore.getState().setHubOpen(true);
        return;
      }

      // Sekuens g → huruf
      const now = Date.now();
      if (key === "g") {
        pendingG = now;
        return;
      }
      if (pendingG && now - pendingG <= 1200) {
        pendingG = 0;
        const target = GO_PAGE[key.toLowerCase()];
        if (target) {
          e.preventDefault();
          haptic("light");
          useRutinaStore.getState().setPage(target);
        }
        return;
      }
      pendingG = 0;
    };

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
}
