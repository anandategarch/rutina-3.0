"use client";

/**
 * Skeleton lembar lazy-load (audit P3: "skeleton untuk seluruh lazy-loaded
 * sheets"). Chunk sheet di-fetch saat pertama kali dipakai — sebelumnya
 * `loading: null` membuat ketukan pertama terasa mati (tidak ada umpan
 * balik) sampai chunk tiba. Placeholder ini menampilkan lembar berbentuk
 * nyata (overlay + panel bawah meluncur masuk dengan kurva yang sama dengan
 * sheet asli 0.34s) berisi baris-baris field dan tombol simpan — pengguna
 * langsung tahu ketukannya bekerja.
 *
 * Sengaja BUKAN komponen vaul Drawer: transient (ratusan ms) dan digantikan
 * sheet asli pada commit yang sama — tanpa manajemen fokus portal yang justru
 * bikin transisi berpindah fokus dua kali.
 */
export default function SheetSkeleton() {
  return (
    <div role="status" aria-label="Membuka lembar" aria-live="polite">
      {/* Overlay redup — fade-in mengikuti timing overlay sheet asli. */}
      <div aria-hidden="true" className="fixed inset-0 z-50 bg-black/50 animate-in fade-in-0" />
      {/* Panel bawah — slide-in kurva vaul (0.34s cubic-bezier(.32,.72,0,1)),
          lebar/jangkar sama dengan DrawerContent (max-w-512). */}
      <div
        aria-hidden="true"
        className="fixed inset-x-0 bottom-0 z-50 mx-auto w-full max-w-[512px] rounded-t-2xl border-t border-border bg-background shadow-lift animate-in slide-in-from-bottom [animation-duration:340ms] [animation-timing-function:cubic-bezier(0.32,0.72,0,1)]"
      >
        {/* Handle affordance — sama seperti sheet asli */}
        <div className="mx-auto mt-3 h-2 w-[100px] rounded-full bg-muted" />
        <div className="skeleton-shimmer px-4 pb-4 pt-3 space-y-4">
          <div className="h-6 w-44 rounded-lg bg-secondary/70" />
          <div className="h-4 w-64 rounded bg-secondary/50" />
          <div className="pt-2 space-y-3">
            <div className="h-14 rounded-xl bg-secondary/60" />
            <div className="h-11 rounded-xl bg-secondary/50" />
            <div className="h-11 rounded-xl bg-secondary/45" />
            <div className="h-11 rounded-xl bg-secondary/40" />
          </div>
          <div className="h-12 rounded-xl bg-secondary/70" />
        </div>
        <div className="h-[max(1.5rem,env(safe-area-inset-bottom,0px))]" />
      </div>
    </div>
  );
}
