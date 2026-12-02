"use client";

import * as React from "react";
import { AlertTriangle } from "lucide-react";

/**
 * Primitif validasi inline untuk seluruh sheet (temuan audit UX):
 *
 * - Temuan "Validasi form hanya berupa toast"  → FieldError: pesan kesalahan
 *   tampil TEPAT DI BAWAH field yang bermasalah, bukan melayang lalu hilang.
 * - Temuan "Gagal simpan hanya berupa toast"   → SaveErrorBanner: pesan gagal
 *   tetap terlihat di footer sampai percobaan berikutnya berhasil (banner
 *   hidup dari state error mutasi React Query — otomatis hilang saat mutate
 *   lagi dan muncul kembali bila gagal lagi).
 *
 * Keduanya memakai role="alert" agar pembaca layar mengumumkan tanpa fokus.
 */

/** Pesan kesalahan inline di bawah field. Pasangkan dengan aria-describedby. */
export function FieldError({ id, message }: { id?: string; message?: string | null }) {
  if (!message) return null;
  return (
    <p id={id} role="alert" className="text-xs font-semibold text-destructive">
      {message}
    </p>
  );
}

/**
 * Banner gagal simpan yang persisten di footer sheet. Error dari mutasi React
 * Query: tetap tampil sampai pengguna mencoba lagi (error di-reset saat mutate
 * berikutnya) atau berhasil.
 */
export function SaveErrorBanner({
  error,
  fallback,
  onRetry,
}: {
  /** Pesan Error, pesan string polos (galat validasi), atau null. */
  error: unknown;
  fallback: string;
  onRetry?: () => void;
}) {
  if (!error) return null;
  const message =
    typeof error === "string"
      ? error
      : error instanceof Error && error.message
        ? error.message
        : fallback;
  return (
    <div
      role="alert"
      className="mb-3 flex items-center gap-3 rounded-xl border border-destructive/30 bg-destructive/10 p-3"
    >
      <AlertTriangle className="h-4 w-4 shrink-0 text-destructive" />
      <p className="min-w-0 flex-1 break-words text-sm font-semibold text-destructive">{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="press flex min-h-[44px] shrink-0 items-center rounded-xl border border-destructive/40 px-3 text-sm font-bold text-destructive"
        >
          Coba Lagi
        </button>
      )}
    </div>
  );
}
