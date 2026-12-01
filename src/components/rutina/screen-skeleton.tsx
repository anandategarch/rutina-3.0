"use client";

/**
 * Skeleton layar lazy-load (audit P3: "skeleton untuk seluruh lazy-loaded
 * screens"). Blok netral setinggi konten umum layar — mencegah lompatan
 * layout saat chunk layar diunduh pertama kali (anti layout-shift; skeleton
 * PULSA halus, bukan spinner penuh layar).
 *
 * Dipakai sebagai placeholder `loading:` next/dynamic untuk semua layar tab
 * (Bugar/Keuangan/Kebiasaan) maupun layar overlay (Jurnal/Statistik/Profil).
 */
export function ScreenSkeleton() {
  return (
    <div
      className="flex flex-col gap-3 px-4 pt-[max(4rem,env(safe-area-inset-top))] pb-6 animate-pulse"
      aria-busy="true"
      aria-label="Memuat layar"
    >
      <div className="h-24 rounded-2xl bg-secondary/70" />
      <div className="h-28 rounded-2xl bg-secondary/60" />
      <div className="h-28 rounded-2xl bg-secondary/50" />
      <div className="h-40 rounded-2xl bg-secondary/40" />
      <div className="h-24 rounded-2xl bg-secondary/30" />
    </div>
  );
}
