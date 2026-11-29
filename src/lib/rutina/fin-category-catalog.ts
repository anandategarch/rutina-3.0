/**
 * Katalog kategori keuangan bawaan — HANYA untuk pengisian pertama kali
 * (tabel FinanceCategory masih kosong) lewat ensureFinCategoryCatalog().
 *
 * Prinsip "pure database" (permintaan produk): pemilih kategori di UI hanya
 * menampilkan baris FinanceCategory milik pengguna — tidak ada lagi daftar
 * kategori sampel yang di-hardcode di klien dan dicampur dengan data DB.
 * Katalog ini hanya dipakai saat instalasi baru supaya pemilih kategori
 * tidak kosong; database yang sudah berisi kategori (migrasi Rutina 2.0 /
 * buatan pengguna) TIDAK pernah ditambahi otomatis — kategori yang dihapus
 * pengguna tidak akan "hidup lagi".
 *
 * Nama memakai bentuk legacy lowercase ("makan", "gaji", …) agar transaksi
 * lama tetap cocok dengan peta ikon/tone di finance-screen, dan tampilan
 * di-ui tetap di-Kapitalkan lewat catLabel().
 *
 * Catatan skema: FinanceCategory.name @unique global — "lainnya" hanya bisa
 * ada satu baris (tipe expense, dipakai juga transaksi transfer yang
 * dipaksa kategori "lainnya" oleh server). Kategori "Lainnya" untuk arus
 * masuk dapat dibuat sendiri oleh pengguna lewat lembar transaksi.
 */

export const FIN_CATEGORY_CATALOG: { name: string; type: "income" | "expense" }[] = [
  // Arus masuk
  { name: "gaji", type: "income" },
  { name: "freelance", type: "income" },
  { name: "hadiah", type: "income" },
  // Arus keluar
  { name: "makan", type: "expense" },
  { name: "transport", type: "expense" },
  { name: "tagihan", type: "expense" },
  { name: "belanja", type: "expense" },
  { name: "hiburan", type: "expense" },
  { name: "kesehatan", type: "expense" },
  { name: "edukasi", type: "expense" },
  { name: "lainnya", type: "expense" },
];
