/**
 * Observability server Rutina — logging terstruktur + klasifikasi error DB.
 *
 * Konteks (audit forensik startup 2026-11-29): insiden "Ada kendala memuat
 * data" berulang di produksi terbukti disebabkan Prisma P2021 (tabel tidak
 * ada) di dalam rantai ensureBootData — namun pesan 500 generik di sisi
 * klien TIDAK MEMUNGKINKAN membedakan "schema drift" vs "DB mati" vs "token
 * read-only" tanpa akses log Vercel. Modul ini membuat SETIAP request penting
 * mencatat jejak yang bisa digrep (prefiks RUTINA-OBS) berisi:
 * requestId, endpoint, status, durasi total, mode DB, kode error, dan
 * klasifikasi error — TANPA token, TANPA konten jurnal, TANPA data pribadi.
 */

export type DbErrorClass =
  | "schema-missing" // P2021/P2022/P2023 — tabel/kolom tak ada (drift) ← insiden produksi
  | "auth" // token DB ditolak / tidak punya izin tulis
  | "readonly" // DB read-only (token read-only)
  | "network" // koneksi DB tak terjangkau (P1001, koneksi reset)
  | "timeout" // P1008/P2024 — pool/batas waktu habis
  | "busy" // P2034 / SQLITE_BUSY / LOCKED — kontensi tulis
  | "quota" // kuota/disk penuh
  | "unknown";

const CODE_CLASS: Record<string, DbErrorClass> = {
  P2021: "schema-missing", // table does not exist
  P2022: "schema-missing", // column does not exist
  P2023: "schema-missing", // inconsistent data (FK broken)
  P1001: "network", // can't reach database server
  P1008: "timeout", // operations timed out
  P2024: "timeout", // timed out fetching connection from pool
  P2034: "busy", // transaction write conflict
};

export function classifyDbError(e: unknown): {
  class: DbErrorClass;
  code?: string;
} {
  if (typeof e !== "object" || e === null) return { class: "unknown" };
  const { code, message } = e as { code?: string; message?: string };
  if (code && CODE_CLASS[code]) return { class: CODE_CLASS[code], code };
  const m = (message ?? "").toLowerCase();
  if (m.includes("does not exist") || m.includes("no such table") || m.includes("no such column")) {
    return { class: "schema-missing", code };
  }
  if (m.includes("readonly") || m.includes("read-only")) return { class: "readonly", code };
  if (
    m.includes("unauthorized") ||
    m.includes("authentication") ||
    m.includes("invalid token") ||
    m.includes("permission")
  ) {
    return { class: "auth", code };
  }
  if (m.includes("database is locked") || m.includes("sqlite_busy") || m.includes("sqlite_locked")) {
    return { class: "busy", code };
  }
  if (m.includes("disk full") || m.includes("quota")) return { class: "quota", code };
  if (m.includes("timed out") || m.includes("timeout")) return { class: "timeout", code };
  if (m.includes("fetch failed") || m.includes("econnrefused") || m.includes("unreachable")) {
    return { class: "network", code };
  }
  return { class: "unknown", code };
}

/** Mode database aktif — hanya string, tidak membocorkan URL/token. */
export function dbMode(): "turso" | "sqlite-lokal" {
  return process.env.TURSO_DATABASE_URL ? "turso" : "sqlite-lokal";
}

/** Pesan error singkat yang aman dicatat (tanpa stack panjang/URL). */
function briefMessage(e: unknown): string {
  if (typeof e !== "object" || e === null) return String(e);
  const { message } = e as { message?: string };
  if (!message) return "tanpa pesan";
  // Potong: cukup untuk diagnosis, tidak banjir log serverless.
  return message.replace(/\s+/g, " ").slice(0, 220);
}

function obsLine(fields: Record<string, unknown>): string {
  return `RUTINA-OBS ${JSON.stringify(fields)}`;
}

/**
 * Bungkus handler route dengan pengukuran + logging terstruktur.
 * Tidak mengubah hasil/throw — murni observability, zero side effect.
 * Handler route Next mengembalikan NextResponse (termasuk respons 4xx/5xx
 * yang TIDAK melempar exception) — status dibaca dari objek respons.
 */
export async function observeApi<T>(
  endpoint: string,
  fn: () => Promise<T>,
  extra: Record<string, unknown> = {}
): Promise<T> {
  const reqId = crypto.randomUUID().slice(0, 8);
  const startedAt = Date.now();
  try {
    const result = await fn();
    const status =
      typeof (result as { status?: unknown })?.status === "number"
        ? ((result as { status: number }).status as number)
        : 200;
    const line = {
      reqId,
      endpoint,
      status,
      durationMs: Date.now() - startedAt,
      db: dbMode(),
      ...extra,
    };
    if (status >= 400) console.error(obsLine(line));
    else console.info(obsLine(line));
    return result;
  } catch (e) {
    const { class: errorClass, code } = classifyDbError(e);
    console.error(
      obsLine({
        reqId,
        endpoint,
        status: 500,
        durationMs: Date.now() - startedAt,
        db: dbMode(),
        errorClass,
        errorCode: code ?? null,
        message: briefMessage(e),
        ...extra,
      })
    );
    throw e;
  }
}

/** Log kejadian boot (self-heal/katalog) dengan klasifikasi — tidak ada data pribadi. */
export function obsBootEvent(kind: string, detail: Record<string, unknown>): void {
  console.warn(obsLine({ kind, db: dbMode(), ...detail }));
}
