"use client";

import * as React from "react";

/**
 * AmountInput — input nominal dengan pemisah ribuan LIVE (id-ID: titik).
 *
 * Masalah lama: nominal hanya berformat saat blur (NumberField) atau tampil
 * mentah saat mengetik (lembar transaksi) — "500000" sulit dibaca. Kini
 * separator tampil saat mengetik: 5 → 50 → 500 → 5.000 → 50.000.
 *
 * Posisi caret dijaga berdasar jumlah digit sebelum caret (bukan indeks
 * karakter), sehingga menyisipkan/menghapus digit di tengah tetap akurat
 * meski separator bertambah/berkurang.
 *
 * Parsing dipinjam dari digitsOnly lembar transaksi: tempel "12500,5" atau
 * "12.500,5" dibulatkan jadi "12501" — JANGAN digabung digitnya jadi "125005"
 * (error 1000x). Nol depan dibuang ("05" → "5") agar grup ribuan tidak aneh.
 */

const MAX_DIGITS = 12; // selaras batas wajar server (1e12) pada endpoint keuangan

/** Digit murni dari teks input (mendukung desimal id-ID saat tempel). */
export function amountDigits(s: string): string {
  if (/[,\.]\d{1,2}$/.test(s)) {
    const num = Number(s.replace(/\./g, "").replace(/,/g, "."));
    if (Number.isFinite(num)) return String(Math.round(num));
  }
  const digits = s.replace(/[^\d]/g, "");
  // Buang nol depan berlebih ("007" → "7"); biarkan "0" tunggal tetap sah.
  return digits.replace(/^0+(?=\d)/, "").slice(0, MAX_DIGITS);
}

/** 1250000 → "1.250.000" (gaya id-ID). */
function groupID(digits: string): string {
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

function countDigits(s: string): number {
  let n = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (c >= 48 && c <= 57) n += 1;
  }
  return n;
}

/** Posisi caret setelah `digitCount` digit penuh pada teks berformat. */
function caretForDigits(formatted: string, digitCount: number): number {
  if (digitCount <= 0) return 0;
  let seen = 0;
  for (let i = 0; i < formatted.length; i++) {
    const c = formatted.charCodeAt(i);
    if (c >= 48 && c <= 57) {
      seen += 1;
      if (seen === digitCount) return i + 1;
    }
  }
  return formatted.length;
}

export function AmountInput({
  id,
  value,
  onValueChange,
  placeholder,
  ariaLabel,
  className,
  enterKeyHint,
  onKeyDown,
  onBlur,
  ariaInvalid,
  ariaDescribedby,
  autoFocus,
  disabled,
  ...rest
}: {
  id?: string;
  /** Digit murni (tanpa separator) — sumber kebenaran tetap string digit. */
  value: string;
  onValueChange: (digits: string) => void;
  placeholder?: string;
  ariaLabel?: string;
  className?: string;
  enterKeyHint?: "next" | "done";
  onKeyDown?: (e: React.KeyboardEvent<HTMLInputElement>) => void;
  /** audit UX: validasi angka saat pengguna selesai mengisi (blur). */
  onBlur?: (e: React.FocusEvent<HTMLInputElement>) => void;
  ariaInvalid?: boolean;
  ariaDescribedby?: string;
  autoFocus?: boolean;
  disabled?: boolean;
} & Omit<React.ComponentProps<"input">, "value" | "onChange" | "className" | "placeholder" | "disabled" | "autoFocus">) {
  const ref = React.useRef<HTMLInputElement>(null);
  const formatted = value ? groupID(value) : "";

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const el = e.target;
    const caret = el.selectionStart ?? el.value.length;
    const digitsBefore = countDigits(el.value.slice(0, caret));
    const digits = amountDigits(el.value);
    onValueChange(digits);
    // Kembalikan caret setelah React merender nilai berformat baru.
    requestAnimationFrame(() => {
      const el2 = ref.current;
      if (!el2) return;
      const pos = caretForDigits(groupID(digits), digitsBefore);
      if (el2.selectionStart !== pos || el2.selectionEnd !== pos) {
        el2.setSelectionRange(pos, pos);
      }
    });
  };

  // Atribut a11y standar (aria-label, id, dsb.) kini diteruskan lewat rest —
  // dulu prop kebab-case seperti aria-label dibuang diam-diam sehingga input
  // "Saldo awal" di form dompet inline tanpa nama aksesibel (audit visual 3.0 P1).
  return (
    <input
      ref={ref}
      id={id}
      type="text"
      inputMode="numeric"
      autoComplete="off"
      value={formatted}
      onChange={handleChange}
      onKeyDown={onKeyDown}
      onBlur={onBlur}
      placeholder={placeholder}
      aria-label={ariaLabel}
      aria-invalid={ariaInvalid || undefined}
      aria-describedby={ariaDescribedby}
      enterKeyHint={enterKeyHint}
      autoFocus={autoFocus}
      disabled={disabled}
      className={className}
      {...rest}
    />
  );
}
