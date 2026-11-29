"use client";

import { toast as sonnerToast } from "sonner";

/**
 * Pusat notifikasi rutina — pembungkus tipis di atas Sonner v2, pustaka toast
 * resmi shadcn/ui yang tervalidasi paling pas untuk stack ini (React 19 +
 * Next.js 16 + mobile-first). Alternatif pustaka notifikasi sudah dievaluasi
 * dan TIDAK diadopsi: SweetAlert2/Notyf/iziToast/PNotify bersifat imperative
 * DOM di luar siklus render React (berisiko desink + tidak ada SSR yang aman),
 * Notistack terikat ekosistem MUI, react-toastify/react-hot-toast redundan
 * dengan yang sudah terpasang & tidak terintegrasi token shadcn.
 *
 * Nilai tambah dibanding memanggil sonner.toast langsung: durasi otomatis
 * per-severity. Toast sukses/info hanyalah konfirmasi ringan di layar kecil —
 * hilang cepat supaya tidak menutupi konten mobile; toast error harus
 * persistent (ux-guidelines #138: jangan hilang < 4s sebelum user sempat
 * membacanya). Pemanggil tetap bisa menimpa via `data.duration`.
 */

const DURATION_MS = {
  success: 3000,
  info: 3500,
  warning: 5000,
  error: 8000,
} as const;

type ToastData = Parameters<typeof sonnerToast.success>[1];

function withDuration(
  data?: ToastData,
  severity: keyof typeof DURATION_MS = "info",
): ToastData {
  return { duration: DURATION_MS[severity], ...data };
}

export const toast = {
  success: (message: string, data?: ToastData) =>
    sonnerToast.success(message, withDuration(data, "success")),
  info: (message: string, data?: ToastData) =>
    sonnerToast.info(message, withDuration(data, "info")),
  warning: (message: string, data?: ToastData) =>
    sonnerToast.warning(message, withDuration(data, "warning")),
  error: (message: string, data?: ToastData) =>
    sonnerToast.error(message, withDuration(data, "error")),
  /** Passthrough: toast.loading tidak boleh auto-dismiss (durasi Infinite). */
  loading: sonnerToast.loading,
  promise: sonnerToast.promise,
  dismiss: sonnerToast.dismiss,
};

export type { ToastData };
