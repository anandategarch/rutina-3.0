"use client";

/**
 * Banner offline — kejujuran status jaringan ala aplikasi profesional.
 *
 * Rutina sudah offline-first untuk bacaan (offline-cache menyimpan snapshot
 * query terakhir; layar menghidrasi data lama saat koneksi hilang), tetapi
 * dulu tidak ada umpan balik VISUAL bahwa yang tampil adalah snapshot —
 * pengguna bisa menyalahkan data yang basi ke aplikasi. Kini chip kecil di
 * atas bottom-nav muncul saat navigator offline dan hilang saat kembali
 * online (AnimatePresence slide-up + fade).
 *
 * - Sumber status: useIsOnline() TanStack Query (onlineManager sudah
 *   diandalkan offline-cache; satu sumber kebenaran, tanpa listener kedua).
 * - Aksesibilitas: role="status" aria-live="polite" — diumumkan sekali.
 * - Copy jujur per docs/VOICE.md: fakta dulu ("data terakhir yang tersimpan
 *   ditampilkan"), tanpa jualan, tanpa tanda seru.
 */

import { AnimatePresence, motion } from "framer-motion";
import { WifiOff } from "lucide-react";
import * as React from "react";

/** Status online via navigator + event online/offline (sumber: web standard). */
function useOnlineStatus(): boolean {
  // Nilai awal KONSTAN (true) di server & klien — Node 22 punya objek global
  // `navigator` TANPA onLine (undefined → falsy) sehingga membaca navigator
  // langsung pada initializer membuat server merender banner dan klien tidak
  // (hydration mismatch). Koreksi nyata dilakukan di effect setelah mount;
  // hanya offline-sungguhan yang melihat flash sesaat.
  const [online, setOnline] = React.useState(true);
  React.useEffect(() => {
    setOnline(navigator.onLine);
    const up = () => setOnline(true);
    const down = () => setOnline(false);
    window.addEventListener("online", up);
    window.addEventListener("offline", down);
    return () => {
      window.removeEventListener("online", up);
      window.removeEventListener("offline", down);
    };
  }, []);
  return online;
}

export function OfflineBanner() {
  const isOnline = useOnlineStatus();
  return (
    <AnimatePresence>
      {!isOnline && (
        <motion.div
          key="offline-banner"
          role="status"
          // role="status" sudah implicitly polite — TANPA atribut aria-live
          // eksplisit: Radix hideOthers mengecualikan elemen [aria-live] dari
          // penyembunyian modal, dan banner ini hidup di dalam app-root — satu
          // atribut begitu akan membuat seluruh app-root lolos aria-hidden.
          initial={{ opacity: 0, y: 14, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 10, scale: 0.96 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          className="pointer-events-none fixed bottom-[calc(84px+env(safe-area-inset-bottom,0px))] left-1/2 z-[46] w-[calc(100%-2rem)] max-w-[440px] -translate-x-1/2"
        >
          <div className="flex items-center gap-2.5 rounded-xl border border-border bg-card px-3.5 py-2.5 shadow-lift">
            <WifiOff className="h-4 w-4 shrink-0 text-gold" aria-hidden="true" />
            <p className="min-w-0 text-xs font-semibold leading-snug text-foreground">
              Kamu sedang offline. Data terakhir yang tersimpan sedang ditampilkan.
            </p>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
