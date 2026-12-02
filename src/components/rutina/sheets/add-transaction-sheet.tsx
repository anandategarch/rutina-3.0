"use client";

import * as React from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Loader2, Plus, Banknote, Landmark, Smartphone, ArrowLeftRight, WifiOff, Tag, X, Pencil, Wallet as WalletIcon } from "lucide-react";
import { useOverlayHistory } from "@/lib/rutina/overlay-history";
import { rutinaApi } from "@/lib/rutina/api";
import { invalidateAfterMutation } from "@/lib/rutina/queries";
import { todayStr } from "@/lib/rutina/format";
import type { FinanceCategory, Transaction } from "@/types/rutina";
import { AmountInput, amountDigits } from "@/components/rutina/amount-input";
import { SaveButton, useSaveFlow } from "@/components/rutina/save-button";
import { celebrate } from "@/components/rutina/save-pop";
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle, DrawerDescription } from "@/components/ui/drawer";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { Wallet } from "@/types/rutina";
import { cn } from "@/lib/utils";
import ConfirmDiscard from "@/components/rutina/sheets/confirm-discard";
import { FieldError, SaveErrorBanner } from "@/components/rutina/sheets/field-error";

type TxType = "income" | "expense" | "transfer";

// Kategori keuangan murni dari database (prinsip "pure database" — tanpa
// daftar kategori sampel yang di-hardcode). Instalasi baru diisi katalog
// bawaan SEKALI oleh GET /api/fin-categories; daftar berikutnya sepenuhnya
// milik pengguna (migrasi Rutina 2.0 + buatan sendiri), urut A-Z dari API.

const RECURRING_OPTIONS: { value: "none" | "weekly" | "monthly"; label: string }[] = [
  { value: "none", label: "Tidak berulang" },
  { value: "weekly", label: "Mingguan" },
  { value: "monthly", label: "Bulanan" },
];

const WALLET_TYPE_ICON: Record<string, React.ElementType> = {
  cash: Banknote,
  bank: Landmark,
  ewallet: Smartphone,
};

const NEW_WALLET_TYPES: { value: string; label: string }[] = [
  { value: "cash", label: "Tunai" },
  { value: "bank", label: "Rekening bank" },
  { value: "ewallet", label: "Dompet digital" },
];

function catLabel(c: string) {
  return c.charAt(0).toUpperCase() + c.slice(1);
}

/** 
 * Ambil digit saja untuk nominal — kini hidup di AmountInput (amountDigits):
 * memakai formatNumber id-ID, menangani tempel desimal "12500,5" / "12.500,5".
 */

const SEGMENT: { key: TxType; label: string }[] = [
  { key: "income", label: "Masuk" },
  { key: "expense", label: "Keluar" },
  { key: "transfer", label: "Transfer" },
];

// ===== audit P3: last-used kategori & dompet =====
// Nilai terakhir yang DISIMPAN pengguna (bukan sekadar dipilih) diingat di
// localStorage — pencatatan beruntun (mis. beberapa belanja berturut-turut)
// tidak perlu memilih ulang kategori/dompet yang sama dari awal.
interface TxLast {
  /** Kategori terakhir per arus kas ("expense"/"income"). */
  c?: { expense?: string; income?: string };
  /** Dompet sumber terakhir. */
  w?: string;
  /** Dompet tujuan terakhir (transfer). */
  tw?: string;
}
const TX_LAST_KEY = "rutina:tx-last";

function readTxLast(): TxLast {
  try {
    const raw = localStorage.getItem(TX_LAST_KEY);
    if (!raw) return {};
    const v = JSON.parse(raw) as TxLast;
    return v && typeof v === "object" ? v : {};
  } catch {
    return {};
  }
}

function writeTxLast(next: TxLast) {
  try {
    localStorage.setItem(TX_LAST_KEY, JSON.stringify(next));
  } catch {
    /* localStorage penuh/di-blok — fitur memori opsional, diam saja */
  }
}

const SEGMENT_STYLE: Record<TxType, string> = {
  income: "bg-garden text-white",
  expense: "bg-clay text-white",
  transfer: "bg-vault text-white",
};

export default function AddTransactionSheet({
  open,
  onClose,
  prefill,
  editTx,
}: {
  open: boolean;
  onClose: () => void;
  /** Prefill dari kartu Hari Bolong (Catat Mundur): tanggal hari bolong + catatan. */
  prefill?: { date?: string; note?: string };
  /**
   * audit P2: MODE UBAH — transaksi yang dikoreksi. Saat terisi, form diisi
   * dari nilai transaksi dan simpan menjadi PATCH, bukan POST. Satu sheet,
   * dua peran: koreksi nominal/kategori/dompet/tanggal/catatan tanpa
   * hapus-buat ulang (saldo dompet derived, menyesuaikan otomatis).
   */
  editTx?: Transaction | null;
}) {
  const isEdit = !!editTx;
  const qc = useQueryClient();
  const qWallets = useQuery({
    queryKey: ["wallets"],
    queryFn: rutinaApi.wallets,
    enabled: open,
  });
  // useMemo: array stabil antar render agar useEffect default-dompet tidak jalan berulang
  const wallets: Wallet[] = React.useMemo(() => qWallets.data?.wallets ?? [], [qWallets.data]);

  // Kategori buatan pengguna — hasil migrasi Rutina 2.0 + yang dibuat lewat
  // lembar ini. staleTime 5 menit: daftar jarang berubah, hemat request.
  const qCats = useQuery({
    queryKey: ["fin-categories"],
    queryFn: rutinaApi.finCategories,
    enabled: open,
    staleTime: 5 * 60_000,
  });
  const customCats: FinanceCategory[] = React.useMemo(
    () => (qCats.data?.categories ?? []).filter((c) => !c.archived),
    [qCats.data]
  );

  const [type, setType] = React.useState<TxType>("expense");
  const [amountRaw, setAmountRaw] = React.useState("");
  const [category, setCategory] = React.useState("");
  const [walletId, setWalletId] = React.useState("");
  const [toWalletId, setToWalletId] = React.useState("");
  const [date, setDate] = React.useState(todayStr());
  const [note, setNote] = React.useState("");
  const [recurring, setRecurring] = React.useState("none");

  // audit P3 ("last-used category dan wallet"): seed dari nilai tersimpan —
  // dipasang saat sheet dibuka (mode buat), dipakai efek sinkron & baseline
  // dirty agar lembar yang belum disentuh tidak dianggap kotor.
  const [lastSeeds, setLastSeeds] = React.useState<TxLast>({});

  // ===== Validasi inline (temuan audit UX: bukan toast — pesan di bawah field) =====
  type TxField = "amount" | "category" | "wallet" | "toWallet" | "date";
  const [errors, setErrors] = React.useState<Partial<Record<TxField, string>>>({});
  const clearError = (f: TxField) =>
    setErrors((prev) => (prev[f] ? { ...prev, [f]: undefined } : prev));

  // ===== audit P3: CTA Buat Dompet di dalam form transaksi =====
  // Tanpa dompet, form macet di select kosong + galat submit — kini pengguna
  // bisa membuat dompet pertama tanpa keluar ke layar Keuangan.
  const noWallets =
    wallets.length === 0 && !qWallets.isLoading && !qWallets.isError && !qWallets.isFetching;
  const [newWalletOpen, setNewWalletOpen] = React.useState(false);
  const [nwName, setNwName] = React.useState("");
  const [nwType, setNwType] = React.useState("cash");
  const [nwInit, setNwInit] = React.useState("");
  const [nwError, setNwError] = React.useState<string | undefined>(undefined);
  const createWalletInline = useMutation({
    mutationFn: () =>
      rutinaApi.createWallet({
        name: nwName.trim(),
        type: nwType,
        initialBalance: Number(nwInit || 0),
      }),
    onSuccess: (res) => {
      celebrate({ title: "Dompet dibuat", tone: "vault" });
      qc.invalidateQueries({ queryKey: ["wallets"] });
      setWalletId(res.wallet.id);
      setNewWalletOpen(false);
      setNwName("");
      setNwType("cash");
      setNwInit("");
      setNwError(undefined);
      clearError("wallet");
    },
    onError: (e: Error) => setNwError(e.message),
  });
  const submitNewWallet = () => {
    const name = nwName.trim().slice(0, 60);
    if (!name) {
      setNwError("Nama dompet wajib diisi");
      return;
    }
    setNwError(undefined);
    createWalletInline.mutate();
  };

  // Kategori pilihan: MURNI database (tanpa yang diarsipkan), urut A-Z
  // (orderBy name asc dari /api/fin-categories).
  const categoryOptions = React.useMemo(() => {
    if (type === "transfer") return [];
    return customCats.filter((c) => c.type === type).map((c) => c.name);
  }, [type, customCats]);

  // ===== Tambah kategori baru (inline) =====
  const [newCatOpen, setNewCatOpen] = React.useState(false);
  const [newCatName, setNewCatName] = React.useState("");
  // Galat form kategori baru kini INLINE di bawah input (pola nwError) —
  // bukan toast melayang: pesan melekat pada field, hilang saat mengetik lagi,
  // dan dibacakan pembaca layar lewat FieldError role="alert".
  const [newCatError, setNewCatError] = React.useState<string | undefined>(undefined);
  const createCat = useMutation({
    mutationFn: (body: { name: string; type: "expense" | "income" }) =>
      rutinaApi.createFinCategory(body),
    onSuccess: (res) => {
      celebrate({ title: "Kategori baru tersimpan", tone: "vault" });
      qc.invalidateQueries({ queryKey: ["fin-categories"] });
      setCategory(res.category.name);
      setNewCatOpen(false);
      setNewCatName("");
      setNewCatError(undefined);
    },
    onError: (e: Error) => setNewCatError(e.message),
  });
  const submitNewCat = (ev: React.FormEvent) => {
    ev.preventDefault();
    const name = newCatName.trim().slice(0, 60);
    if (!name) {
      setNewCatError("Nama kategori wajib diisi");
      return;
    }
    setNewCatError(undefined);
    createCat.mutate({ name, type: type === "income" ? "income" : "expense" });
  };

  // Reset form setiap kali sheet dibuka. MODE UBAH: isi dari transaksi
  // terpilih; MODE BUAT: form bersih + prefill Catat Mundur (tanggal hari
  // bolong) dihormati bila valid & tidak di masa depan — validasi ganda di
  // klien sejalan dengan tolak-tanggal-masa-depan di server.
  React.useEffect(() => {
    if (!open) return;
    if (editTx) {
      setLastSeeds({});
      setType(editTx.type);
      setAmountRaw(amountDigits(String(editTx.amount)));
      setCategory(editTx.type === "transfer" ? "lainnya" : editTx.category);
      setWalletId(editTx.walletId);
      setToWalletId(editTx.toWalletId ?? "");
      setDate(editTx.date <= todayStr() ? editTx.date : todayStr());
      setNote(editTx.note ?? "");
      setRecurring(editTx.recurring);
    } else {
      // audit P3: seed last-used — kategori/dompet terakhir yang DISIMPAN
      // mengisi form baru; validasi keberadaan tetap di efek sinkron di
      // bawah (dompet terhapus / kategori diarsipkan jatuh ke default).
      const last = readTxLast();
      setLastSeeds(last);
      setType("expense");
      setAmountRaw("");
      setCategory(last.c?.expense ?? "");
      setWalletId(last.w ?? "");
      setToWalletId(last.tw ?? "");
      setDate(
        prefill?.date && prefill.date <= todayStr() ? prefill.date : todayStr()
      );
      setNote(prefill?.note ? prefill.note : "");
      setRecurring("none");
    }
    setNewCatOpen(false);
    setNewCatName("");
    setErrors({});
    setNewWalletOpen(false);
    setNwName("");
    setNwType("cash");
    setNwInit("");
    setNwError(undefined);
    // Kategori dibiarkan kosong oleh reset; efek sinkron di bawah yang mengisi
    // default (kategori pertama arus "keluar") — urutan efek PENTING: reset
    // dulu, baru sinkron, agar default tidak tertimpa kembali jadi "".
  }, [open, editTx, prefill?.date, prefill?.note]);

  // Sinkron pilihan kategori dengan daftar murni-DB: isi kategori pertama
  // saat sheet dibuka / daftar termuat, dan bersihkan pilihan yang tak lagi
  // valid (mis. ganti arus kas, kategori dihapus). Diletakkan SETELAH efek
  // reset di atas supaya default terpasang paling akhir. Default kini
  // menghormati last-used per arus kas (audit P3).
  React.useEffect(() => {
    if (!open) return;
    setCategory((cur) => {
      if (categoryOptions.length === 0) return "";
      if (categoryOptions.includes(cur)) return cur;
      const seed = type === "transfer" ? undefined : lastSeeds.c?.[type];
      if (seed && categoryOptions.includes(seed)) return seed;
      return categoryOptions[0];
    });
  }, [open, categoryOptions, lastSeeds, type]);

  // Default dompet saat data wallets tersedia. MODE UBAH lewati: dompet sudah
  // diisi dari transaksi — efek default justru akan menimpa pilihan yang
  // disimpan (mis. transfer ke dompet pertama abjad ikut tergeser). Seed
  // last-used dipakai bila dompetnya masih ada (audit P3).
  React.useEffect(() => {
    if (!open || editTx || wallets.length === 0) return;
    setWalletId((cur) => (cur && wallets.some((w) => w.id === cur) ? cur : wallets[0].id));
    // Referensi dompet tujuan = dompet SUMBER saat ini (bukan wallets[0]):
    // transfer selalu berakhir dengan tujuan ≠ sumber tanpa perlu menunggu
    // pengguna menyentuh kedua select.
    setToWalletId((cur) =>
      cur && cur !== walletId && wallets.some((w) => w.id === cur)
        ? cur
        : (wallets.find((w) => w.id !== walletId)?.id ?? "")
    );
  }, [open, editTx, wallets, walletId]);

  const pickSourceWallet = (v: string) => {
    setWalletId(v);
    if (v === toWalletId) {
      setToWalletId(wallets.find((w) => w.id !== v)?.id ?? "");
    }
  };

  // Ganti jenis transaksi → kategori ikut kategori pertama arus baru,
  // supaya pemasukan tidak pernah terkirim dengan kategori pengeluaran
  // (bug lama). Efek sinkron di atas juga membersihkan pilihan tak valid.
  const pickType = (t: TxType) => {
    setType(t);
  };

  const invalidateFinance = React.useCallback(() => {
    // audit 1-b P2: helper tunggal — selalu home + stats + day-detail (Stats).
    invalidateAfterMutation(qc, ["transactions", "wallets", "budgets", "vault-misses"]);
  }, [qc]);

  // Guard dobel-submit SINKRON: klik tombol (onClick) + submit form native
  // tiba di tick yang sama di lingkungan iframe sandbox — flag isPending
  // belum sempat ter-update di antara keduanya (dua transaksi kembar pernah
  // tercipta di milidetik yang sama). Ref dibaca/ditulis sinkron.
  const submitLockRef = React.useRef(false);
  // Animasi simpan: sukses ditahan ±1,1 dtk (centang tergambar) lalu lembar menutup sendiri.
  const { saved, complete } = useSaveFlow(onClose);
  const saveTx = useMutation({
    mutationFn: (body: Record<string, unknown>) =>
      editTx ? rutinaApi.updateTransaction(editTx.id, body) : rutinaApi.createTransaction(body),
    onSuccess: () => {
      celebrate({
        title: isEdit ? "Perubahan tersimpan" : "Transaksi tersimpan",
        tone: "vault",
      });
      // audit P3: catat kategori/dompet yang barusan DISIMPAN sebagai
      // last-used (khusus mode buat — mengubah transaksi lama tidak
      // menggeser default untuk entri baru).
      if (!editTx) {
        const prev = readTxLast();
        writeTxLast({
          c: type === "transfer" ? prev.c : { ...prev.c, [type]: category },
          w: walletId,
          tw: type === "transfer" ? toWalletId : prev.tw,
        });
      }
      invalidateFinance();
      complete();
    },
    // Galat simpan TIDAK di-toast lagi — SaveErrorBanner di footer sudah
    // menampilkannya secara persisten tepat di samping tombol Simpan (dua
    // kanal untuk satu kegagalan hanya menambah dengung).
    onError: () => {},
    onSettled: () => {
      submitLockRef.current = false;
    },
  });

  // ===== Dirty-guard: jangan buang input yang sudah diketik diam-diam =====
  // MODE UBAH: baseline = nilai asli transaksi (apa pun yang berubah → konfirmasi
  // buang). MODE BUAT: dompet sumber/tujuan diisi otomatis oleh efek default,
  // jadi dibandingkan dengan nilai default tersebut — bukan string kosong — agar
  // sheet yang belum disentuh tidak pernah dianggap kotor.
  const editAmountRaw = editTx ? amountDigits(String(editTx.amount)) : "";
  // Baseline dirty mengikuti default BARU (audit P3): bila lembar terbuka
  // dengan seed last-used, nilai seed itulah "belum disentuh" — bukan
  // wallets[0]/kategori pertama, agar sheet yang baru dibuka tidak langsung
  // dianggap kotor dan menghalangi penutupan.
  const seedWallet =
    lastSeeds.w && wallets.some((w) => w.id === lastSeeds.w) ? lastSeeds.w : undefined;
  const defaultWalletId = seedWallet ?? wallets[0]?.id ?? "";
  const seedToWallet =
    lastSeeds.tw && lastSeeds.tw !== defaultWalletId && wallets.some((w) => w.id === lastSeeds.tw)
      ? lastSeeds.tw
      : undefined;
  const defaultToWalletId =
    seedToWallet ?? wallets.find((w) => w.id !== defaultWalletId)?.id ?? "";
  const seedCategory = type === "transfer" ? undefined : lastSeeds.c?.[type];
  const defaultCategory =
    type === "transfer"
      ? "lainnya"
      : seedCategory && categoryOptions.includes(seedCategory)
        ? seedCategory
        : (categoryOptions[0] ?? "");
  const dirty = editTx
    ? type !== editTx.type ||
      amountRaw !== editAmountRaw ||
      category !== (editTx.type === "transfer" ? "lainnya" : editTx.category) ||
      walletId !== editTx.walletId ||
      toWalletId !== (editTx.toWalletId ?? "") ||
      date !== editTx.date ||
      note !== (editTx.note ?? "") ||
      recurring !== editTx.recurring
    : type !== "expense" ||
      amountRaw !== "" ||
      category !== defaultCategory ||
      note !== "" ||
      recurring !== "none" ||
      date !== todayStr() ||
      (wallets.length > 0 && (walletId !== defaultWalletId || toWalletId !== defaultToWalletId));
  const [confirmDiscard, setConfirmDiscard] = React.useState(false);
  // audit P3 #9/#10: konfirmasi = layer tersendiri di atas sheet — Back
  // pertama menutup konfirmasi SAJA (sheet tetap terbuka), Back kedua
  // menutup sheet-nya.
  useOverlayHistory(confirmDiscard, () => setConfirmDiscard(false));
  const handleOpenChange = (o: boolean) => {
    if (!o) {
      // Sukses sedang tampil: tutup langsung tanpa interogasi buang-perubahan.
      if (saved) {
        onClose();
        return;
      }
      if (dirty && !saveTx.isPending) {
        setConfirmDiscard(true);
        return;
      }
      onClose();
    }
  };

  const amount = Number(amountRaw || 0);
  const targetWallets = wallets.filter((w) => w.id !== walletId);

  // audit UX (blur): validasi angka saat pengguna SELESAI mengisi — bukan
  // menuduh saat field masih kosong karena sedang dalam proses diisi.
  const handleAmountBlur = () => {
    if (amountRaw !== "" && amount <= 0) {
      setErrors((prev) => ({ ...prev, amount: "Nominal harus lebih dari 0" }));
    } else {
      clearError("amount");
    }
  };

  // audit G2: lihat add-habit-sheet — iframe sandbox tanpa allow-forms
  // memblokir submisi form native; handler juga dipanggil dari onClick tombol.
  const handleSubmit = (ev?: { preventDefault: () => void }) => {
    ev?.preventDefault();
    // audit 3-b#7: guard dobel-submit (onClick + Enter/submit bersamaan) —
    // kini sinkron lewat ref (lihat catatan submitLockRef di atas).
    if (submitLockRef.current || saveTx.isPending) return;
    // Temuan audit UX "Biarkan pengguna mencoba, lalu jelaskan kesalahannya":
    // tombol tidak dimatikan sebelum percobaan — validasi kumpul SEMUA
    // kesalahan, tampil inline di bawah tiap field, lalu fokus ke yang pertama.
    const errs: Partial<Record<TxField, string>> = {};
    if (!wallets.length) {
      errs.wallet = qWallets.isLoading
        ? "Dompet belum termuat — coba sebentar lagi"
        : "Belum ada dompet — buat dulu lewat tombol Buat Dompet";
    }
    if (amount <= 0) {
      errs.amount =
        amountRaw === "" ? "Nominal wajib diisi" : "Nominal harus lebih dari 0";
    }
    if (wallets.length && !walletId) {
      errs.wallet = "Dompet sumber wajib dipilih";
    }
    if (type === "transfer") {
      if (!toWalletId) {
        errs.toWallet = "Dompet tujuan wajib dipilih";
      } else if (toWalletId === walletId) {
        errs.toWallet = "Dompet tujuan harus berbeda";
      }
    } else if (!category) {
      // Daftar kategori murni dari database — bisa kosong bila belum ada
      // kategori untuk arus kas ini; arahkan membuat kategori dulu.
      errs.category = "Pilih kategori, atau buat kategori baru di bawah";
    }
    if (!date) {
      errs.date = "Tanggal wajib diisi";
    }
    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      const firstId = errs.amount
        ? "tx-amount"
        : errs.category
          ? "tx-category"
          : errs.wallet
            ? "tx-wallet"
            : errs.toWallet
              ? "tx-wallet-target"
              : "tx-date";
      document.getElementById(firstId)?.focus();
      return;
    }
    setErrors({});
    submitLockRef.current = true;
    saveTx.mutate({
      type,
      amount,
      category: type === "transfer" ? "lainnya" : category,
      walletId,
      toWalletId: type === "transfer" ? toWalletId : undefined,
      date,
      note: note.trim() || undefined,
      recurring,
    });
  };

  return (
    <Drawer open={open} onOpenChange={handleOpenChange}>
      <DrawerContent className="max-h-[92svh]">
        <DrawerHeader className="pb-2">
          <DrawerTitle>{isEdit ? "Ubah Transaksi" : "Catat Transaksi"}</DrawerTitle>
          <DrawerDescription>
            {isEdit
              ? "Perbarui nominal, kategori, dompet, tanggal, atau catatan — saldo dompet menyesuaikan otomatis."
              : "Pencatatan masuk, keluar, atau transfer antar dompet."}
          </DrawerDescription>
        </DrawerHeader>
        <form onSubmit={handleSubmit} className="flex flex-col min-h-0">
          <div className="space-y-4 overflow-y-auto scroll-thin px-4 pb-4">
            {/* Segmented toggle */}
            <div className="grid grid-cols-3 gap-1 rounded-xl bg-secondary p-1 [--r-gap:0.25rem]">
              {SEGMENT.map((s) => (
                <button
                  key={s.key}
                  type="button"
                  onClick={() => pickType(s.key)}
                  aria-pressed={type === s.key}
                  className={cn(
                    "press r-inner min-h-[44px] text-sm font-bold transition-colors",
                    type === s.key ? SEGMENT_STYLE[s.key] : "text-muted-foreground"
                  )}
                >
                  {s.label}
                </button>
              ))}
            </div>

            {/* Nominal — pemisah ribuan tampil langsung saat mengetik
                (AmountInput menjaga posisi caret; nilai tetap digit murni) */}
            <div>
              <Label htmlFor="tx-amount" className="sr-only">
                Nominal
              </Label>
              <div className="flex h-14 items-center gap-2 rounded-xl border border-input bg-card px-4 focus-within:ring-2 focus-within:ring-ring/40 has-[input[aria-invalid=true]]:border-destructive/60">
                <span className="text-lg font-bold text-muted-foreground">Rp</span>
                <AmountInput
                  id="tx-amount"
                  value={amountRaw}
                  onValueChange={(v) => {
                    setAmountRaw(v);
                    clearError("amount");
                  }}
                  onBlur={handleAmountBlur}
                  placeholder="0"
                  aria-label="Nominal transaksi"
                  ariaInvalid={!!errors.amount}
                  ariaDescribedby={errors.amount ? "tx-amount-error" : undefined}
                  enterKeyHint="next"
                  onKeyDown={(e) => {
                    // Enter → lompat ke field berikutnya (bukan submit form)
                    if (e.key !== "Enter") return;
                    e.preventDefault();
                    document.getElementById(type === "transfer" ? "tx-wallet" : "tx-category")?.focus();
                  }}
                  className="w-full bg-transparent text-2xl font-bold tabular outline-none placeholder:text-muted-foreground"
                />
              </div>
              <FieldError id="tx-amount-error" message={errors.amount} />
            </div>

            {/* Kategori (bukan transfer) */}
            {type !== "transfer" && (
              <div className="space-y-1.5">
                <Label htmlFor="tx-category">Kategori</Label>
                <Select
                  value={category}
                  onValueChange={(v) => {
                    setCategory(v);
                    clearError("category");
                  }}
                >
                  <SelectTrigger
                    id="tx-category"
                    className="w-full min-h-[44px]"
                    aria-invalid={!!errors.category || undefined}
                    aria-describedby={errors.category ? "tx-category-error" : undefined}
                  >
                    <SelectValue
                      placeholder={
                        qCats.isLoading
                          ? "Memuat kategori…"
                          : categoryOptions.length === 0
                            ? "Belum ada kategori. Buat di bawah"
                            : "Pilih kategori"
                      }
                    />
                  </SelectTrigger>
                  <SelectContent className="max-h-72">
                    {categoryOptions.length === 0 ? (
                    <div className="px-3 py-2 text-xs text-muted-foreground">
                        {qCats.isError
                          ? "Kategori gagal dimuat. Coba buka ulang lembar ini."
                          : qCats.isLoading
                            ? "Memuat kategori…"
                            : "Belum ada kategori untuk arus kas ini. Tambahkan lewat tombol di bawah."}
                    </div>
                    ) : (
                    categoryOptions.map((c) => (
                      <SelectItem key={c} value={c} className="break-words">
                        {catLabel(c)}
                      </SelectItem>
                    ))
                    )}
                  </SelectContent>
                </Select>
                <FieldError id="tx-category-error" message={errors.category} />
                {newCatOpen && <FieldError id="tx-newcat-error" message={newCatError} />}
                {newCatOpen ? (
                  // Div + tombol — JANGAN <form> bersarang di dalam form utama
                  // (HTML melarang form dalam form; klik submit bisa salah sasaran).
                  <div className="flex items-center gap-2">
                    <Input
                      value={newCatName}
                      onChange={(e) => {
                        setNewCatName(e.target.value);
                        if (newCatError) setNewCatError(undefined);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          submitNewCat(e);
                        }
                      }}
                      placeholder={`Nama kategori ${type === "income" ? "pemasukan" : "pengeluaran"}`}
                      maxLength={60}
                      className="min-h-[44px]"
                      aria-label="Nama kategori baru"
                      aria-invalid={!!newCatError || undefined}
                      aria-describedby={newCatError ? "tx-newcat-error" : undefined}
                    />
                    <button
                      type="button"
                      onClick={submitNewCat}
                      disabled={createCat.isPending}
                      className="press flex min-h-[44px] shrink-0 items-center gap-1 rounded-xl bg-garden px-3 text-sm font-bold text-white disabled:opacity-60"
                    >
                      {createCat.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Tag className="h-4 w-4" />}
                      Simpan
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setNewCatOpen(false);
                        setNewCatName("");
                        setNewCatError(undefined);
                      }}
                      aria-label="Batal tambah kategori"
                      className="press flex min-h-[44px] shrink-0 items-center rounded-xl border border-border/70 px-3 text-muted-foreground"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setNewCatOpen(true)}
                    className="press flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-border/70 py-2 text-xs font-semibold text-muted-foreground hover:text-garden-deep"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Tambah kategori baru
                  </button>
                )}
              </div>
            )}

            {/* Dompet sumber */}
            <div className="space-y-1.5">
              <Label htmlFor="tx-wallet">{type === "transfer" ? "Dompet Sumber" : "Dompet"}</Label>
              {noWallets ? (
                /* audit P3 ("CTA Buat Dompet di form transaksi"): tanpa dompet,
                   dulu pengguna mentok di select kosong + galat submit tanpa
                   jalan keluar — kini dompet pertama bisa dibuat di tempat. */
                <div className="rounded-xl border-2 border-dashed border-vault/40 bg-vault-soft/40 p-4">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-vault-soft text-vault-deep">
                      <WalletIcon className="h-4.5 w-4.5" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-bold">Belum ada dompet</p>
                      <p className="text-xs leading-snug text-muted-foreground">
                        Transaksi butuh dompet — buat pertamamu di sini.
                      </p>
                    </div>
                  </div>
                  {newWalletOpen ? (
                    <div className="mt-3 space-y-2">
                      <Input
                        value={nwName}
                        onChange={(e) => {
                          setNwName(e.target.value);
                          setNwError(undefined);
                        }}
                        placeholder="Nama dompet (cth. Dompet Utama)"
                        maxLength={60}
                        aria-label="Nama dompet baru"
                        className="min-h-[44px]"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <Select value={nwType} onValueChange={setNwType}>
                          <SelectTrigger aria-label="Tipe dompet baru" className="min-h-[44px]">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {NEW_WALLET_TYPES.map((t) => (
                              <SelectItem key={t.value} value={t.value}>
                                {t.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <div className="flex h-11 items-center gap-1.5 rounded-xl border border-input bg-card px-3">
                          <span className="text-sm font-bold text-muted-foreground">Rp</span>
                          <AmountInput
                            value={nwInit}
                            onValueChange={setNwInit}
                            placeholder="Saldo awal (ops.)"
                            aria-label="Saldo awal dompet baru"
                            className="w-full bg-transparent text-sm font-bold tabular outline-none placeholder:text-muted-foreground"
                          />
                        </div>
                      </div>
                      <FieldError message={nwError} />
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setNewWalletOpen(false);
                            setNwName("");
                            setNwInit("");
                            setNwError(undefined);
                          }}
                          className="press min-h-[44px] flex-1 rounded-xl border border-border/70 text-sm font-bold text-muted-foreground"
                        >
                          Batal
                        </button>
                        <button
                          type="button"
                          onClick={submitNewWallet}
                          disabled={createWalletInline.isPending}
                          className="press min-h-[44px] flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-vault text-sm font-bold text-white disabled:opacity-60"
                        >
                          {createWalletInline.isPending ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Plus className="h-4 w-4" />
                          )}
                          Buat Dompet
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setNewWalletOpen(true)}
                      className="press mt-3 flex min-h-[48px] w-full items-center justify-center gap-1.5 rounded-xl bg-vault text-sm font-bold text-white"
                    >
                      <Plus className="h-4 w-4" />
                      Buat Dompet
                    </button>
                  )}
                </div>
              ) : (
                <>
                  <Select
                    value={walletId}
                    onValueChange={(v) => {
                      pickSourceWallet(v);
                      clearError("wallet");
                    }}
                  >
                    <SelectTrigger
                      id="tx-wallet"
                      className="w-full min-h-[44px]"
                      aria-invalid={!!errors.wallet || undefined}
                      aria-describedby={errors.wallet ? "tx-wallet-error" : undefined}
                    >
                      <SelectValue placeholder="Pilih dompet" />
                    </SelectTrigger>
                    <SelectContent>
                      {wallets.map((w) => {
                        const Icon = WALLET_TYPE_ICON[w.type] ?? Banknote;
                        return (
                          <SelectItem key={w.id} value={w.id}>
                            <span className="flex min-w-0 items-center gap-2">
                              <Icon className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                              {/* Audit teks 2026-12: nama dompet membungkus di dropdown. */}
                              <span className="break-words leading-snug">{w.name}</span>
                            </span>
                          </SelectItem>
                        );
                      })}
                    </SelectContent>
                  </Select>
                </>
              )}
              <FieldError id="tx-wallet-error" message={errors.wallet} />
            </div>
            {type === "transfer" && (
              <div className="space-y-1.5">
                <Label htmlFor="tx-wallet-target" className="flex items-center gap-1.5">
                  <ArrowLeftRight className="h-3.5 w-3.5" />
                  Dompet Tujuan
                </Label>
                <Select
                  value={toWalletId}
                  onValueChange={(v) => {
                    setToWalletId(v);
                    clearError("toWallet");
                  }}
                >
                  <SelectTrigger
                    id="tx-wallet-target"
                    className="w-full min-h-[44px]"
                    aria-invalid={!!errors.toWallet || undefined}
                    aria-describedby={errors.toWallet ? "tx-wallet-target-error" : undefined}
                  >
                    <SelectValue placeholder="Pilih dompet tujuan" />
                  </SelectTrigger>
                  <SelectContent>
                    {targetWallets.map((w) => {
                      const Icon = WALLET_TYPE_ICON[w.type] ?? Banknote;
                      return (
                        <SelectItem key={w.id} value={w.id}>
                          <span className="flex min-w-0 items-center gap-2">
                            <Icon className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                            <span className="break-words leading-snug">{w.name}</span>
                          </span>
                        </SelectItem>
                      );
                    })}
                  </SelectContent>
                </Select>
                <FieldError id="tx-wallet-target-error" message={errors.toWallet} />
              </div>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="tx-date">Tanggal</Label>
              {/* audit D-L1: max hari ini (WIB) — guard server kini nyata,
                  picker mencegah lebih awal */}
              <Input
                id="tx-date"
                type="date"
                max={todayStr()}
                value={date}
                onChange={(e) => {
                  setDate(e.target.value);
                  clearError("date");
                }}
                aria-invalid={!!errors.date || undefined}
                aria-describedby={errors.date ? "tx-date-error" : undefined}
                className="min-h-[44px] tabular"
              />
              <FieldError id="tx-date-error" message={errors.date} />
            </div>

            {/* Catatan */}
            <div className="space-y-1.5">
              <Label htmlFor="tx-note">Catatan</Label>
              <Input
                id="tx-note"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="cth. Makan siang, bensin, Netflix"
                className="min-h-[44px]"
                enterKeyHint="done"
                maxLength={140}
              />
            </div>

            {/* Berulang */}
            <div className="space-y-1.5">
              <Label htmlFor="tx-recurring">Berulang</Label>
              <Select value={recurring} onValueChange={setRecurring}>
                <SelectTrigger id="tx-recurring" className="w-full min-h-[44px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {RECURRING_OPTIONS.map((r) => (
                    <SelectItem key={r.value} value={r.value}>
                      {r.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* ===== Submit (footer sticky di luar area scroll) ===== */}
          <div className="border-t border-border/60 bg-background p-4 pb-[max(1.5rem,env(safe-area-inset-bottom,0px))]">
            {qWallets.isError && (
              <div className="mb-3 flex items-center gap-3 rounded-xl border border-destructive/30 bg-destructive/10 p-3">
                <WifiOff className="h-4 w-4 shrink-0 text-destructive" />
                <p className="min-w-0 flex-1 text-sm font-semibold text-destructive">Gagal memuat dompet</p>
                <button
                  type="button"
                  onClick={() => qWallets.refetch()}
                  className="press flex min-h-[44px] shrink-0 items-center rounded-xl border border-destructive/40 px-3 text-sm font-bold text-destructive"
                >
                  Coba Lagi
                </button>
              </div>
            )}
            {/* Temuan audit UX: gagal simpan tetap terlihat (banner), bukan
                toast yang menghilang — hilang saat percobaan berikutnya. */}
            <SaveErrorBanner
              error={saveTx.error}
              fallback="Gagal menyimpan transaksi"
              onRetry={() => handleSubmit()}
            />
            <SaveButton
              state={saved ? "success" : saveTx.isPending ? "saving" : "idle"}
              label={isEdit ? "Simpan Perubahan" : "Simpan Transaksi"}
              icon={isEdit ? <Pencil className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
              onClick={(e) => {
                e.preventDefault();
                handleSubmit();
              }}
              className="min-h-[48px] bg-vault text-white"
            />
          </div>
        </form>

        {/* Konfirmasi buang perubahan yang belum disimpan */}
        <ConfirmDiscard open={confirmDiscard} onOpenChange={setConfirmDiscard} onConfirm={onClose} />
      </DrawerContent>
    </Drawer>
  );
}
