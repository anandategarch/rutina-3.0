import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { jakartaToday, isValidDateStr } from "@/lib/rutina/format";

export const dynamic = "force-dynamic";

const TX_TYPES = ["income", "expense", "transfer"];
const RECURRING = ["none", "weekly", "monthly"];

// audit B3-B3: bulatkan nilai uang ke 2 desimal
const round2 = (n: number) => Math.round(n * 100) / 100;

function bad(error: string, status = 400) {
  return NextResponse.json({ error }, { status });
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;

    await db.transaction.delete({ where: { id } });

    return NextResponse.json({ ok: true });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2025") {
      return NextResponse.json({ error: "Transaksi tidak ditemukan" }, { status: 404 });
    }
    console.error("DELETE /api/transactions/[id] error", e);
    return NextResponse.json({ error: "Gagal menghapus transaksi" }, { status: 500 });
  }
}

/**
 * PATCH — koreksi transaksi yang sudah tercatat (audit P2: edit transaksi).
 *
 * Semantik merge: field yang tidak dikirim mempertahankan nilai lama; field
 * yang dikirim divalidasi dengan aturan yang sama persis dengan POST (satu
 * sumber kebenaran aturan kas). Saldo dompet TIDAK disimpan di wallet —
 * balance = initialBalance + Σ arus kas (dihitung ulang saat GET /api/wallets),
 * sehingga edit transaksi otomatis merekonsiliasi saldo tanpa jurnal balik.
 */
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const existing = await db.transaction.findUnique({ where: { id } });
    if (!existing) return bad("Transaksi tidak ditemukan", 404);

    const body = await req.json().catch(() => ({}));

    // ---- Tipe: opsional; dikirim harus valid ----
    let type = existing.type;
    if (body.type !== undefined) {
      if (typeof body.type !== "string" || !TX_TYPES.includes(body.type)) {
        return bad("Tipe transaksi tidak valid");
      }
      type = body.type;
    }

    // ---- Nominal: opsional; dikirim harus > 0 dan wajar ----
    let amount = existing.amount;
    if (body.amount !== undefined) {
      const n = Number(body.amount);
      if (!Number.isFinite(n) || n <= 0) return bad("Nominal harus lebih dari 0");
      amount = round2(n);
      if (amount > 1e12) return bad("Nominal tidak wajar");
    }

    // ---- Dompet sumber: opsional; dikirim harus ada di database ----
    let walletId = existing.walletId;
    if (body.walletId !== undefined) {
      if (typeof body.walletId !== "string" || !body.walletId) {
        return bad("Dompet sumber wajib dipilih");
      }
      const wallet = await db.wallet.findUnique({ where: { id: body.walletId } });
      if (!wallet) return bad("Dompet sumber tidak ditemukan", 404);
      walletId = body.walletId;
    }

    // ---- Dompet tujuan: hanya relevan untuk transfer ----
    let toWalletId: string | null = type === "transfer" ? existing.toWalletId : null;
    if (type === "transfer") {
      const tw = body.toWalletId !== undefined ? body.toWalletId : existing.toWalletId;
      if (typeof tw !== "string" || !tw) {
        return bad("Dompet tujuan wajib dipilih untuk transfer");
      }
      if (tw === walletId) return bad("Dompet tujuan tidak boleh sama dengan dompet sumber");
      if (tw !== existing.toWalletId) {
        const target = await db.wallet.findUnique({ where: { id: tw } });
        if (!target) return bad("Dompet tujuan tidak ditemukan", 404);
      }
      toWalletId = tw;
    }

    // ---- Kategori: transfer selalu "lainnya"; selain itu opsional ----
    let category = existing.category;
    if (type === "transfer") {
      category = "lainnya";
    } else if (body.category !== undefined) {
      if (typeof body.category !== "string" || !body.category.trim()) {
        return bad("Kategori wajib diisi");
      }
      category = body.category.trim().slice(0, 60);
    }

    // ---- Tanggal: opsional; dikirim harus valid & tidak di masa depan ----
    let date = existing.date;
    if (body.date !== undefined) {
      if (typeof body.date !== "string" || !body.date.trim()) return bad("Tanggal wajib diisi");
      date = body.date.trim();
      if (!isValidDateStr(date)) return bad("Format tanggal tidak valid");
      if (date > jakartaToday()) return bad("Tanggal tidak boleh di masa depan");
    }

    // ---- Berulang: opsional; dikirim harus salah satu enum ----
    let recurring = existing.recurring;
    if (body.recurring !== undefined) {
      if (!RECURRING.includes(body.recurring)) return bad("Nilai berulang tidak valid");
      recurring = body.recurring;
    }

    // ---- Catatan: opsional; string kosong berarti menghapus catatan ----
    let note = existing.note;
    if (body.note !== undefined) {
      if (body.note === null) {
        note = null;
      } else if (typeof body.note === "string") {
        note = body.note.trim() ? body.note.trim().slice(0, 500) : null;
      } else {
        return bad("Catatan tidak valid");
      }
    }

    const transaction = await db.transaction.update({
      where: { id },
      data: { type, amount, category, walletId, toWalletId, date, note, recurring },
      include: { wallet: true, toWallet: true },
    });

    return NextResponse.json({ transaction });
  } catch (e) {
    console.error("PATCH /api/transactions/[id] error", e);
    return NextResponse.json({ error: "Gagal memperbarui transaksi" }, { status: 500 });
  }
}
