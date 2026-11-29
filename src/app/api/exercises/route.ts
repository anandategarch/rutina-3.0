import { NextResponse } from "next/server";
import { db } from "@/lib/rutina/server";
import { ensureSchemaReady, ensureExerciseCatalog } from "@/lib/rutina/boot";
import { classifyDbError, obsBootEvent } from "@/lib/rutina/obs";

export const dynamic = "force-dynamic";

// GET /api/exercises → { exercises } library gerakan beban
//
// Katalog gerakan (data referensi aplikasi, bukan data pengguna) diimpor LAZY
// oleh route ini (pemilik sah katalog Exercise — perf/critical-first-load;
// dulu dibayar oleh SEMUA route via ensureBootData) — sekali per proses via
// memo once(), dengan guard P2002. Audit E-B1: fungsi ensure lokal yang dulu
// di sini bisa balapan createMany saat dua request pertama berbarengan → 500
// "Gagal memuat library gerakan".
export async function GET() {
  try {
    await ensureSchemaReady();
    try {
      await ensureExerciseCatalog();
    } catch (e) {
      const { class: errorClass, code } = classifyDbError(e);
      obsBootEvent("boot:catalog-failed", { catalog: "exercise", errorClass, errorCode: code ?? null });
    }
    const exercises = await db.exercise.findMany({
      orderBy: [{ muscleGroup: "asc" }, { name: "asc" }],
      take: 500, // audit B3-B4: batasi hasil query
    });
    return NextResponse.json({ exercises });
  } catch (e) {
    console.error("exercises GET error", e);
    return NextResponse.json({ error: "Gagal memuat library gerakan" }, { status: 500 });
  }
}
