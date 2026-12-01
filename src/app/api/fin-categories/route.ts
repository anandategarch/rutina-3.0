import { NextResponse } from "next/server";
import { withIdempotency } from "@/lib/rutina/idempotency";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { ensureFinCategoryCatalog } from "@/lib/rutina/catalog-ensure";

export const dynamic = "force-dynamic";

function bad(error: string, status = 400) {
  return NextResponse.json({ error }, { status });
}

/**
 * Kategori keuangan (FinanceCategory) — SUMBER TUNGGAL pemilih kategori.
 * Hasil migrasi Rutina 2.0 (tabel rutina_fin_categories + katalog legacy)
 * masuk lewat sini juga: UI memuat daftar ini dan menampilkan persis
 * isinya (prinsip "pure database" — tanpa campuran daftar kategori
 * yang di-hardcode di klien).
 */

export async function GET() {
  try {
    // Instalasi baru (tabel kosong) diisi katalog bawaan SEKALI; database
    // yang sudah punya kategori tidak pernah ditambahi otomatis. Kegagalan
    // seeding tidak menjatuhkan pembacaan — daftar kosong tetap jujur.
    await ensureFinCategoryCatalog().catch(() => 0);
    const categories = await db.financeCategory.findMany({
      orderBy: [{ archived: "asc" }, { name: "asc" }],
    });
    return NextResponse.json({ categories });
  } catch (e) {
    console.error("GET /api/fin-categories error", e);
    return NextResponse.json({ error: "Gagal memuat kategori" }, { status: 500 });
  }
}

// FIX timeout simpan: kategori buatan tidak idempotent — bungkus idempotency.
export async function POST(req: Request) {
  return withIdempotency(req, () => POST_impl(req));
}

async function POST_impl(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));

    const name = typeof body.name === "string" ? body.name.trim().slice(0, 60) : "";
    const type = body.type === "income" ? "income" : body.type === "expense" ? "expense" : "";

    if (!name) return bad("Nama kategori wajib diisi");
    if (!type) return bad("Tipe kategori harus income atau expense");

    // Anti-duplikat tak peka huruf besar/kecil (selaras pola /api/budgets)
    const all = await db.financeCategory.findMany({ select: { name: true } });
    const norm = name.toLowerCase();
    if (all.some((c) => c.name.trim().toLowerCase() === norm)) {
      return bad("Kategori dengan nama ini sudah ada", 409);
    }

    const category = await db.financeCategory.create({
      // id tanpa @default di schema (baris legacy migrasi mempertahankan id
      // aslinya) — kategori baru memakai konvensi penamaan legacy fcat-<ts>.
      data: { id: `fcat-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`, name, type },
    });
    return NextResponse.json({ category }, { status: 201 });
  } catch (e) {
    // Balapan dua POST nama sama (unique) → 409, bukan 500 generik
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      return bad("Kategori dengan nama ini sudah ada", 409);
    }
    console.error("POST /api/fin-categories error", e);
    return NextResponse.json({ error: "Gagal menyimpan kategori" }, { status: 500 });
  }
}
