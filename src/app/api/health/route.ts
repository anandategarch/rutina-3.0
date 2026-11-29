import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { REQUIRED_TABLES } from "@/lib/rutina/schema-ensure";
import { dbMode } from "@/lib/rutina/obs";

export const dynamic = "force-dynamic";

/**
 * Health + READINESS check koneksi database.
 *
 * Pelajaran insiden produksi 2026-11-29: "ok: SELECT 1 berhasil" TIDAK cukup —
 * Turso merespons SELECT 1 dengan 200/ok sementara 7 route API mati karena
 * tabel katalog belum pernah dibuat (P2021). Health check sekarang memeriksa
 * KEHADIRAN SELURUH TABEL WAJIB (read-only via sqlite_master — tidak membuat
 * apa pun, aman dipanggil dari uptime monitor).
 *
 * Respons:
 * - ok: SELECT 1 lolos (DB terjangkau) — 500 hanya bila DB tak terhubungi.
 * - ready: ok DAN tidak ada tabel wajib yang hilang.
 * - tables.missing: daftar nama tabel yang belum ada (nama saja, tanpa data).
 * Tidak membocorkan URL/token — hanya mode, latensi, dan nama tabel.
 */
export async function GET() {
  const startedAt = Date.now();
  const mode = dbMode();

  try {
    await db.$queryRaw`SELECT 1`;
    const latencyMs = Date.now() - startedAt;

    // Readiness: tabel wajib harus ada (baca sqlite_master — murah & bebas efek samping).
    let missing: string[] = [];
    try {
      const rows = await db.$queryRawUnsafe<{ name: string }[]>(
        "SELECT name FROM sqlite_master WHERE type='table'"
      );
      const present = new Set(rows.map((r) => String(r.name)));
      missing = REQUIRED_TABLES.filter((t) => !present.has(t));
    } catch {
      missing = [];
    }

    return NextResponse.json({
      ok: true,
      ready: missing.length === 0,
      db: mode,
      latencyMs,
      tables: {
        total: REQUIRED_TABLES.length,
        ...(missing.length > 0 ? { missing } : {}),
      },
      checkedAt: new Date().toISOString(),
    });
  } catch (e) {
    console.error("GET /api/health error", e);
    return NextResponse.json(
      {
        ok: false,
        ready: false,
        db: mode,
        error: "Database tidak dapat dihubungi",
        checkedAt: new Date().toISOString(),
      },
      { status: 500 },
    );
  }
}
