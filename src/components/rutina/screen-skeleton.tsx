"use client";

/**
 * Skeleton layar lazy-load (audit P3: "skeleton untuk seluruh lazy-loaded
 * screens"). Blok netral setinggi konten umum layar — mencegah lompatan
 * layout saat chunk layar diunduh pertama kali (anti layout-shift).
 *
 * Konvensi motion.csv #15: sweep gradient `.skeleton-shimmer` (bukan
 * animate-pulse — satu bahasa skeleton dengan seluruh layar), dan
 * reduced-motion menjatuhkannya ke latar statis.
 *
 * Dipakai sebagai placeholder `loading:` next/dynamic untuk semua layar tab
 * (Bugar/Keuangan/Kebiasaan) maupun layar overlay (Jurnal/Statistik/Profil).
 */
export function ScreenSkeleton() {
  return (
    <div
      className="flex flex-col gap-3 px-4 pt-[max(4rem,env(safe-area-inset-top))] pb-6"
      role="status"
      aria-busy="true"
      aria-label="Memuat layar"
    >
      <div className="h-24 rounded-2xl bg-secondary/70 skeleton-shimmer" />
      <div className="h-28 rounded-2xl bg-secondary/60 skeleton-shimmer" />
      <div className="h-28 rounded-2xl bg-secondary/50 skeleton-shimmer" />
      <div className="h-40 rounded-2xl bg-secondary/40 skeleton-shimmer" />
      <div className="h-24 rounded-2xl bg-secondary/30 skeleton-shimmer" />
    </div>
  );
}
