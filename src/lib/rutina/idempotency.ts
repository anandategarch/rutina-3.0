import { NextResponse } from "next/server";

/**
 * Lapisan idempotency-replay untuk endpoint mutasi yang TIDAK aman dijalankan
 * dua kali (create apa pun, toggle check-in habit, kontribusi dana delta,
 * rekonsiliasi dompet).
 *
 * Latar (fix timeout simpan transaksi): client Rutina kini melakukan auto-retry
 * untuk mutasi yang gagal di lapisan transport (timeout / koneksi putus /
 * 502-504 gateway). Retry hanya aman bila server bisa mengenali "percobaan
 * ulang dari operasi yang sama" — itu tugas header kustom `x-rutina-key` yang
 * dipasang client pada SETIAP panggilan mutasi logis (satu UUID, dipakai ulang
 * di semua attempt retry-nya).
 *
 * Kontrak:
 * - Request TANPA header `x-rutina-key` → dijalankan normal (kompatibel penuh
 *   dengan curl, skrip, dan pemanggil lama).
 * - Request DENGAN key yang sudah tercatat → balas hasil cache tanpa eksekusi
 *   ulang, dengan header `x-rutina-replayed: 1` (mudah diobservasi di log).
 * - Key yang sedang diproses (double-flight dua tab) → tunggu hasil eksekusi
 *   pertama, lalu balas hasil yang sama.
 * - Hanya hasil deterministik yang di-cache: 2xx (sukses) dan 4xx (validasi).
 *   Error 5xx TIDAK di-cache — bila server sempat bermasalah, percobaan ulang
 *   boleh mengeksekusi ulang setelah pulih.
 *
 * Penyimpanan: memori proses (LRU + TTL 10 menit, maks 300 entri). Aplikasi
 * Rutina berjalan single-instance dengan SQLite lokal, jadi cache in-process
 * sudah menutup kasus nyata: retry terjadi dalam hitungan detik setelah
 * request asli. Cache kosong setelah restart server = perilaku lama (eksekusi
 * normal), bukan kegagalan.
 */

const TTL_MS = 10 * 60 * 1000;
const MAX_ENTRIES = 300;

type CachedResult = {
  status: number;
  bodyText: string;
  contentType: string;
  at: number;
};

const completed = new Map<string, CachedResult>();
const inflight = new Map<string, Promise<CachedResult>>();

function sweep(now: number) {
  for (const [k, v] of completed) {
    if (now - v.at > TTL_MS) completed.delete(k);
  }
  // Batasi ukuran: buang entri tertua (Map mempertahankan urutan insertion)
  while (completed.size > MAX_ENTRIES) {
    const oldest = completed.keys().next().value;
    if (oldest === undefined) break;
    completed.delete(oldest);
  }
}

function cachedResponse(c: CachedResult, replayed: boolean): Response {
  const res = new NextResponse(c.bodyText, {
    status: c.status,
    headers: {
      "Content-Type": c.contentType,
      ...(replayed ? { "x-rutina-replayed": "1" } : {}),
    },
  });
  // Mutasi lewat gerbang proxy tetap harus bisa dibaca JS origin opaque
  res.headers.set("Access-Control-Allow-Origin", "*");
  return res;
}

function cacheable(status: number): boolean {
  return (status >= 200 && status < 300) || (status >= 400 && status < 500);
}

/**
 * Bungkus handler mutasi non-idempotent:
 *   export async function POST(req: Request) {
 *     return withIdempotency(req, async () => { ...logika lama... });
 *   }
 */
export async function withIdempotency(
  req: Request,
  run: () => Promise<Response>
): Promise<Response> {
  const key = req.headers.get("x-rutina-key");
  if (!key) return run();

  const now = Date.now();
  sweep(now);

  const done = completed.get(key);
  if (done && now - done.at <= TTL_MS) return cachedResponse(done, true);

  const pending = inflight.get(key);
  if (pending) return cachedResponse(await pending, true);

  const exec = (async (): Promise<CachedResult> => {
    const res = await run();
    const contentType = res.headers.get("content-type") ?? "application/json";
    const bodyText = await res.text();
    const record: CachedResult = {
      status: res.status,
      bodyText,
      contentType,
      at: Date.now(),
    };
    if (cacheable(res.status)) completed.set(key, record);
    return record;
  })();

  inflight.set(key, exec);
  try {
    const record = await exec;
    // Eksekusi pertama balas hasil asli (bukan bendera replay)
    return cachedResponse(record, false);
  } finally {
    inflight.delete(key);
  }
}
