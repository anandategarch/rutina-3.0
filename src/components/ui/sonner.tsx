"use client"

import { useTheme } from "next-themes"
import { Toaster as Sonner, ToasterProps } from "sonner"
import { AlertTriangle, CircleCheck, CircleX, Info } from "lucide-react"

/**
 * Toaster Rutina — kartu kertas token app dengan aksen warna semantik brand
 * (bukan palet default Sonner). Success/info = garden, warning = gold,
 * error = clay; ikon ditentukan eksplisit supaya tidak ada warna hijau
 * neon Sonner lolos. Momen sukses utama (simpan/hapus/arsip) TIDAK lewat
 * sini — itu tugas SavePop; slot ini menyisakan pesan sesat/error/info.
 */
const Toaster = ({ toastOptions, ...props }: ToasterProps) => {
  const { theme = "system" } = useTheme()

  return (
    <Sonner
      theme={theme as ToasterProps["theme"]}
      className="toaster group"
      style={
        {
          "--normal-bg": "var(--popover)",
          "--normal-text": "var(--popover-foreground)",
          "--normal-border": "var(--border)",
        } as React.CSSProperties
      }
      icons={{
        success: <CircleCheck className="h-[18px] w-[18px] text-garden" aria-hidden="true" />,
        error: <CircleX className="h-[18px] w-[18px] text-clay" aria-hidden="true" />,
        info: <Info className="h-[18px] w-[18px] text-garden" aria-hidden="true" />,
        warning: <AlertTriangle className="h-[18px] w-[18px] text-gold" aria-hidden="true" />,
      }}
      toastOptions={{
        // Radius & elevasi toast mengikuti token app (shadow-lift punya varian
        // .dark di globals.css; border via var(--border)). Aksen border per
        // severity memakai token brand via variant data-[type] Sonner.
        // Per-key merge: pemanggil tetap bisa menimpa kelas per-slot.
        ...toastOptions,
        classNames: {
          toast:
            "rounded-2xl shadow-lift border-border data-[type=error]:border-clay/40 data-[type=warning]:border-gold/50 data-[type=info]:border-garden/35 data-[type=success]:border-garden/35",
          description: "text-muted-foreground",
          ...toastOptions?.classNames,
        },
      }}
      {...props}
    />
  )
}

export { Toaster }
