import { NextResponse } from "next/server";
import { db } from "@/lib/rutina/server";
import { daysBetween, jakartaToday } from "@/lib/rutina/format";
import { ensureSchemaReady, ensureQuoteCatalog } from "@/lib/rutina/boot";
import { classifyDbError, obsBootEvent } from "@/lib/rutina/obs";

export const dynamic = "force-dynamic";

// Hari acuan agar indeks kutipan stabil dan berganti tepat saat berganti hari di WIB
const QUOTE_EPOCH = "2024-01-01";

export async function GET() {
  try {
    // perf/critical-first-load: schema readiness (fast-path 1 query) + top-up
    // katalog kutipan LAZY di sini — route ini pemilik sah katalog Quote.
    // Kegagalan top-up dicatat & ditoleransi (kutipan → null, jujur), bukan 500:
    // sebelumnya katalog di-seed oleh ensureBootData di SEMUA route — kini hanya
    // route yang benar-benar membutuhkan yang membayar biayanya (sekali/proses).
    await ensureSchemaReady();
    try {
      await ensureQuoteCatalog();
    } catch (e) {
      const { class: errorClass, code } = classifyDbError(e);
      obsBootEvent("boot:catalog-failed", { catalog: "quote", errorClass, errorCode: code ?? null });
    }
    // audit B2-M4: orderBy id — indeks kutipan harian deterministik atas urutan baris DB
    const quotes = await db.quote.findMany({ orderBy: { id: "asc" } });
    let quote: (typeof quotes)[number] | null = null;
    if (quotes.length > 0) {
      const dayIndex =
        ((daysBetween(QUOTE_EPOCH, jakartaToday()) % quotes.length) + quotes.length) %
        quotes.length;
      quote = quotes[dayIndex];
    }
    return NextResponse.json({ quote });
  } catch (e) {
    console.error("quote GET error", e);
    return NextResponse.json({ error: "Gagal memuat kutipan" }, { status: 500 });
  }
}
