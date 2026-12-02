"use client";

/**
 * Haptic feedback (getar halus) untuk momen interaksi kunci — sentuhan
 * "native feel" ala aplikasi profesional di ponsel yang mendukung Vibration
 * API (Android Chrome, PWA ter-install). Di platform tanpa dukungan
 * (iOS Safari web) atau saat pengguna memilih reduce motion, fungsi ini
 * no-op tanpa error — semua pemanggil aman dipasang tanpa kondisi.
 *
 * Pola dipilih pendek (≤ 20ms umumnya) agar terasa seperti ketukan tombol,
 * bukan alarm. Jangan menambah pola baru tanpa kebutuhan — getar yang sering
 * terasa murahan (craft-floor: feedback harus selalu bermakna).
 */

type HapticPattern = "light" | "medium" | "success";

const PATTERNS: Record<HapticPattern, number | number[]> = {
  light: 8,
  medium: 14,
  // Ketukan ganda pendek — momen "tercatat rapi" (SavePop). Jeda 60ms antara
  // ketukan terasa seperti stempel dua kali, bukan buzz panjang.
  success: [10, 60, 10],
};

export function haptic(pattern: HapticPattern = "light"): void {
  if (typeof window === "undefined") return;
  const nav = window.navigator as Navigator & { vibrate?: (p: number | number[]) => boolean };
  if (typeof nav.vibrate !== "function") return;
  try {
    nav.vibrate(PATTERNS[pattern]);
  } catch {
    // Beberapa browser melempar NotSupportedError meski API ada — abaikan.
  }
}
