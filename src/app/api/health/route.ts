import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { readSchemaReadiness } from "@/lib/rutina/schema-ensure";
import { dbMode } from "@/lib/rutina/obs";

export const dynamic = "force-dynamic";

/**
 * Health + READINESS check koneksi database.
 *
 * Pelajaran insiden produksi 2026-11-29: "ok: SELECT 1 berhasil" TIDAK cukup —
 * Turso merespons SELECT 1 dengan 200/ok sementara 7 route API mati karena
 * tabel katalog belum pernah dibuat (P2021). Health check sekarang memeriksa
 * KEHADIRAN SELURUH TABEL + KOLOM + INDEKS wajib dalam SATU query baca
 * (sqlite_master — read-only, tanpa efek samping, aman dari uptime monitor).
 *
 * Respons:
 * - ok      : SELECT 1 lolos (DB terjangkau) — 500 hanya bila DB tak terhubungi.
 * - ready   : ok DAN skema lengkap (tabel + kolom + indeks wajib).
 * - tables  : daftar tabel wajib yang hilang (nama saja, tanpa data).
 * - columns : daftar kolom wajib yang hilang ("Tabel.kolom").
 * - indexes : daftar indeks wajib yang hilang (indeks = performa query, bukan
 *   keberadaan data — route tetap bisa melayani tanpa indeks).
 * Tidak membocorkan URL/token — hanya mode, latensi, dan nama skema.
 */
export async function GET() {
  const startedAt = Date.now();
  const mode = dbMode();

  try {
    await db.$queryRaw`SELECT 1`;
    const latencyMs = Date.now() - startedAt;

    // Readiness penuh: tabel + kolom + indeks dalam satu query murah.
    let readiness = {
      missingTables: [] as string[],
      missingColumns: [] as Array<{ table: string; column: string }>,
      missingIndexes: [] as string[],
      healthy: true,
    };
    try {
      readiness = await readSchemaReadiness();
    } catch {
      // sqlite_master tak terbaca (kebijakan row Turso?) — ok tetap true,
      // ready dilaporkan konservatif false agar tidak menyembunyikan masalah.
      readiness = {
        missingTables: ["<tidak-terbaca>"],
        missingColumns: [],
        missingIndexes: [],
        healthy: false,
      };
    }

    return NextResponse.json({
      ok: true,
      ready: readiness.healthy,
      db: mode,
      latencyMs,
      tables: {
        total: 18,
        ...(readiness.missingTables.length > 0 ? { missing: readiness.missingTables } : {}),
      },
      ...(readiness.missingColumns.length > 0
        ? { columns: { missing: readiness.missingColumns.map((c) => `${c.table}.${c.column}`) } }
        : {}),
      ...(readiness.missingIndexes.length > 0
        ? { indexes: { missing: readiness.missingIndexes } }
        : {}),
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
