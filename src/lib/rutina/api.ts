"use client";

// ============ Typed API client for Rutina ============

/**
 * Timeout per kategori request:
 * - GET 30 dtk: route API di dev (Turbopack) dikompilasi on-demand — hit pertama
 *   setelah restart server bisa menunggu kompilasi berat (log: 8.5s untuk "/").
 *   Timeout 15 dtk memicu AbortSignal → query gagal → layar "Ada kendala memuat
 *   data" padahal server hidup. 30 dtk menutup kasus cold-compile + jaringan lambat.
 * - Mutasi 15 dtk per percobaan: tulis server nyaris selalu < 1 dtk (audit: POST
 *   transaksi 44 ms, 30 POST konkuren 30/201). Angka kecil sengaja dipilih agar
 *   auto-retry (lihat bawah) punya ruang: total anggaran tunggu ~49 dtk untuk
 *   server yang sibuk/kompilasi/restart, alih-alih gagal sekali di 20 dtk.
 *
 * FIX "Waktu tunggu habis" saat simpan transaksi:
 * Akar masalahnya BUKAN handler server (cepat & sehat), melainkan jendela saat
 * server dev sibuk/hang (kompilasi Turbopack, restart) dan gateway menahan
 * koneksi tanpa jawaban. Sebelumnya mutasi tidak pernah di-retry — sekali
 * timeout, user langsung melihat error. Kini mutasi di-retry otomatis untuk
 * kegagalan TRANSPORT saja (timeout / koneksi putus / 502-504 gateway), dengan
 * header idempotency `x-rutina-key` yang sama di semua attempt supaya server
 * bisa membalas hasil cache tanpa eksekusi ganda (lihat lib/rutina/idempotency.ts).
 * Error validasi (4xx) dan 5xx handler TIDAK di-retry.
 */
const GET_TIMEOUT_MS = 30_000;
const MUTATION_TIMEOUT_MS = 15_000;
// Jeda sebelum percobaan ke-2 dan ke-3 (backoff pendek — server dev pulih dalam
// hitungan detik setelah kompilasi/restart selesai).
const MUTATION_RETRY_DELAYS_MS = [1_200, 3_000] as const;
// Status gateway/transien yang layak di-retry: server baru selesai restart.
const RETRYABLE_STATUS = new Set([502, 503, 504]);

function newTimeoutError(isMutation: boolean): Error {
  const e = isMutation
    ? new Error(
        "Server sedang sibuk dan belum merespons. Data formulirmu masih aman — tunggu sebentar, kami sudah mencoba ulang otomatis."
      )
    : new Error("Waktu tunggu habis. Server sedang sibuk atau koneksi lambat. Coba lagi.");
  // Nama dipertahankan agar lapisan retry bisa membedakan timeout dari error lain
  e.name = "TimeoutError";
  return e;
}

function newConnectionError(): Error {
  // fetch() gagal total: server mati / restart / jaringan putus
  const e = new Error("Tidak bisa terhubung ke server. Periksa koneksi lalu coba lagi.");
  e.name = "ConnectionError";
  return e;
}

function describeFetchError(err: unknown, isMutation: boolean): Error {
  if (err instanceof DOMException && (err.name === "TimeoutError" || err.name === "AbortError")) {
    return newTimeoutError(isMutation);
  }
  if (err instanceof TypeError) {
    return newConnectionError();
  }
  return err instanceof Error ? err : new Error("Terjadi kesalahan tak terduga.");
}

function freshMutationKey(): string {
  const c = globalThis.crypto;
  // randomUUID hanya ada di secure context — fallback aman untuk konteks lain
  if (c && typeof c.randomUUID === "function") return c.randomUUID();
  return `k${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}-${Math
    .random()
    .toString(36)
    .slice(2, 10)}`;
}

async function attempt<T>(url: string, init: RequestInit | undefined, isMutation: boolean, mutationKey?: string): Promise<T> {
  // Signal eksplisit dari caller (mis. React Query) DIKOMBINASI dengan batas
  // waktu sendiri — audit 1-b: `init.signal ?? timeout` dulu membuat caller
  // signal MENONAKTIFKAN timeout total (tak ada guard 30 dtk).
  const limitSignal = AbortSignal.timeout(isMutation ? MUTATION_TIMEOUT_MS : GET_TIMEOUT_MS);
  const signal =
    init?.signal && typeof AbortSignal.any === "function"
      ? AbortSignal.any([init.signal, limitSignal])
      : (init?.signal ?? limitSignal);
  // audit G1: header kustom HANYA untuk gerbang destruktif. Sebelumnya semua
  // request membawa "x-rutina-client" — header non-simple memicu CORS
  // preflight OPTIONS di konteks origin opaque (iframe Preview Panel
  // sandboxed), menggandakan request per GET dan membuat muat pertama
  // bergantung pada jawaban preflight. Endpoint biasa tidak menuntut header
  // ini (gate di proxy.ts hanya memeriksa /api/danger/* dan /api/import).
  const isDestructiveEndpoint =
    url.includes("/api/danger/") || url.includes("/api/import");
  let res: Response;
  try {
    res = await fetch(url, {
      ...init,
      signal,
      headers: {
        // audit 1-b P2: GET/DELETE tanpa body tidak perlu Content-Type.
        ...(isMutation ? { "Content-Type": "application/json" } : {}),
        // FIX timeout simpan: satu key per operasi mutasi logis — semua attempt
        // retry memakai key YANG SAMA sehingga server bisa membalas hasil cache
        // (x-rutina-key ditanggapi lib/rutina/idempotency.ts) tanpa risiko
        // data ganda / toggle kebalik.
        ...(isMutation && mutationKey ? { "x-rutina-key": mutationKey } : {}),
        // audit E-B7: tanda tangan klien aplikasi — gerbang destruktif
        // (/api/danger/*, /api/import) di proxy.ts menolak mutasi tanpa header
        // ini; form/iframe lintas origin tidak bisa memasang header kustom.
        ...(isDestructiveEndpoint ? { "x-rutina-client": "1" } : {}),
        ...(init?.headers || {}),
      },
    });
  } catch (err) {
    throw describeFetchError(err, isMutation);
  }
  if (!res.ok) {
    // Body error bisa berupa HTML gateway (502/504) — jangan biarkan
    // res.json() melempar SyntaxError mentah ke pengguna.
    const body = await res.json().catch(() => ({}));
    const e = new Error(
      (body as { error?: string }).error || `Request gagal (${res.status})`
    ) as Error & { status?: number; name?: string };
    e.status = res.status; // status dipertahankan agar UI bisa membedakan 4xx vs 5xx
    throw e;
  }
  // audit 1-b P1: respons 200 dari gateway antara bisa berupa HTML kosong
  // (interstitial) — parse gagal diterjemahkan jadi pesan yang jelas, bukan
  // "Unexpected token '<'".
  try {
    return (await res.json()) as T;
  } catch {
    throw new Error(
      "Respons server tidak dapat dibaca. Coba lagi sebentar."
    );
  }
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const isMutation = init?.method !== undefined && init.method !== "GET";
  // Key dibuat SEKALI per operasi logis dan dipakai ulang di semua attempt retry.
  const mutationKey = isMutation ? freshMutationKey() : undefined;
  const totalAttempts = isMutation ? 1 + MUTATION_RETRY_DELAYS_MS.length : 1;

  let lastError: unknown;
  for (let attemptNo = 0; attemptNo < totalAttempts; attemptNo++) {
    if (attemptNo > 0) {
      const wait = MUTATION_RETRY_DELAYS_MS[attemptNo - 1];
      await new Promise((r) => setTimeout(r, wait));
      // Caller membatalkan (mis. sheet ditutup) — hentikan tanpa retry
      if (init?.signal?.aborted) break;
    }
    try {
      return await attempt<T>(url, init, isMutation, mutationKey);
    } catch (err) {
      lastError = err;
      if (!isMutation) throw err;
      const e = err as Error & { status?: number };
      const transportFailure =
        e.name === "TimeoutError" ||
        e.name === "ConnectionError" ||
        (e.status !== undefined && RETRYABLE_STATUS.has(e.status));
      if (!transportFailure || attemptNo === totalAttempts - 1) throw err;
      // lanjut ke attempt berikutnya
    }
  }
  throw lastError instanceof Error ? lastError : new Error("Terjadi kesalahan tak terduga.");
}

export const api = {
  get: <T>(url: string) => request<T>(url),
  post: <T>(url: string, body?: unknown) =>
    request<T>(url, { method: "POST", body: JSON.stringify(body ?? {}) }),
  patch: <T>(url: string, body?: unknown) =>
    request<T>(url, { method: "PATCH", body: JSON.stringify(body ?? {}) }),
  delete: <T>(url: string) => request<T>(url, { method: "DELETE" }),
};

// ============ Module endpoints ============

import type {
  BodyMetric,
  Budget,
  CheckIn,
  ExerciseItem,
  FinanceCategory,
  FoodEntry,
  FoodItem,
  Habit,
  HomePayload,
  JournalEntry,
  Profile,
  QuoteItem,
  SavingsGoal,
  SearchResults,
  StatsPayload,
  Transaction,
  VaultMisses,
  Wallet,
  Workout,
} from "@/types/rutina";

export const rutinaApi = {
  // audit B2-H2: ?date= opsional — beranda dapat dimuat untuk tanggal terpilih
  home: (date?: string) =>
    api.get<HomePayload>(`/api/home${date ? `?date=${encodeURI(date)}` : ""}`),
  profile: () => api.get<{ profile: Profile }>("/api/profile"),
  updateProfile: (body: Partial<Pick<Profile, "name" | "identityVoice" | "dailyMissionTarget">>) =>
    api.patch<{ profile: Profile }>("/api/profile", body),

  habits: () =>
    api.get<{
      habits: Habit[];
      /** Runtun keseluruhan dari server (riwayat penuh, habit aktif saja) — audit D-M2 */
      overallStreak?: { current: number; best: number };
      /** Jumlah check-in seumur hidup (semua habit) untuk tahap Taman — audit D-M2 */
      lifetimeCheckIns?: number;
    }>("/api/habits"),
  createHabit: (body: Record<string, unknown>) => api.post<{ habit: Habit }>("/api/habits", body),
  updateHabit: (id: string, body: Record<string, unknown>) =>
    api.patch<{ habit: Habit }>(`/api/habits/${id}`, body),
  deleteHabit: (id: string) => api.delete<{ ok: boolean }>(`/api/habits/${id}`),
  checkHabit: (id: string, date: string, value?: number) =>
    api.post<{ log: import("@/types/rutina").HabitLog | null }>(`/api/habits/${id}/check`, { date, value }),

  // Rumah Kaca — pelindung runtun dari satu hari bolong karena lupa
  shieldHabit: (id: string, date: string) =>
    api.post<{ shield: { id: string; habitId: string; date: string } }>(`/api/habits/${id}/shield`, { date }),
  unshieldHabit: (id: string, date: string) =>
    api.delete<{ ok: boolean }>(`/api/habits/${id}/shield?date=${date}`),

  workouts: () => api.get<{ workouts: Workout[] }>("/api/workouts"),
  createWorkout: (body: Record<string, unknown>) => api.post<{ workout: Workout }>("/api/workouts", body),
  deleteWorkout: (id: string) => api.delete<{ ok: boolean }>(`/api/workouts/${id}`),

  foods: () => api.get<{ entries: FoodEntry[] }>("/api/foods"),
  createFood: (body: Record<string, unknown>) => api.post<{ entry: FoodEntry }>("/api/foods", body),
  deleteFood: (id: string) => api.delete<{ ok: boolean }>(`/api/foods/${id}`),
  foodItems: (q?: string) => api.get<{ items: FoodItem[] }>(`/api/food-items${q ? `?q=${encodeURIComponent(q)}` : ""}`),

  checkins: () => api.get<{ checkins: CheckIn[] }>("/api/checkins"),
  upsertCheckin: (body: Record<string, unknown>) => api.post<{ checkin: CheckIn }>("/api/checkins", body),
  bodyMetrics: () => api.get<{ metrics: BodyMetric[] }>("/api/body-metrics"),
  upsertBodyMetric: (body: Record<string, unknown>) => api.post<{ metric: BodyMetric }>("/api/body-metrics", body),
  exercises: () => api.get<{ exercises: ExerciseItem[] }>("/api/exercises"),

  wallets: () => api.get<{ wallets: Wallet[] }>("/api/wallets"),
  createWallet: (body: Record<string, unknown>) => api.post<{ wallet: Wallet }>("/api/wallets", body),
  deleteWallet: (id: string) => api.delete<{ ok: boolean }>(`/api/wallets/${id}`),
  transactions: () => api.get<{ transactions: Transaction[] }>("/api/transactions"),
  createTransaction: (body: Record<string, unknown>) =>
    api.post<{ transaction: Transaction }>("/api/transactions", body),
  // audit P2: koreksi transaksi tanpa hapus-buat ulang — saldo dompet dihitung
  // ulang otomatis dari arus kas (balance derived), jadi PATCH cukup satu panggilan.
  updateTransaction: (id: string, body: Record<string, unknown>) =>
    api.patch<{ transaction: Transaction }>(`/api/transactions/${id}`, body),
  deleteTransaction: (id: string) => api.delete<{ ok: boolean }>(`/api/transactions/${id}`),
  budgets: () => api.get<{ budgets: Budget[] }>("/api/budgets"),
  createBudget: (body: Record<string, unknown>) => api.post<{ budget: Budget }>("/api/budgets", body),

  // Kategori keuangan buatan pengguna (selain kategori bawaan aplikasi)
  finCategories: () => api.get<{ categories: FinanceCategory[] }>("/api/fin-categories"),
  createFinCategory: (body: { name: string; type: "expense" | "income" }) =>
    api.post<{ category: FinanceCategory }>("/api/fin-categories", body),

  // Jaga Catatan — deteksi hari bolong & rekonsiliasi kas
  vaultMisses: () => api.get<VaultMisses>("/api/vault/misses"),
  reconcileWallet: (id: string, actualBalance: number) =>
    api.post<{ reconciled: boolean; delta: number; transaction: Transaction | null }>(
      `/api/wallets/${id}/reconcile`,
      { actualBalance }
    ),

  goals: () => api.get<{ goals: SavingsGoal[] }>("/api/goals"),
  createGoal: (body: Record<string, unknown>) => api.post<{ goal: SavingsGoal }>("/api/goals", body),
  // Kontribusi dana: kirim DELTA (increment atomik di server) — aman dari race
  // dua kontribusi cepat, bukan read-modify-write dari cache klien.
  contributeToGoal: (id: string, contribution: number) =>
    api.patch<{ goal: SavingsGoal }>(`/api/goals/${id}`, { contribution }),
  updateGoal: (id: string, body: Record<string, unknown>) =>
    api.patch<{ goal: SavingsGoal }>(`/api/goals/${id}`, body),

  journal: () => api.get<{ entries: JournalEntry[] }>("/api/journal"),
  createJournal: (body: Record<string, unknown>) => api.post<{ entry: JournalEntry }>("/api/journal", body),
  updateJournal: (id: string, body: Record<string, unknown>) =>
    api.patch<{ entry: JournalEntry }>(`/api/journal/${id}`, body),
  deleteJournal: (id: string) => api.delete<{ ok: boolean }>(`/api/journal/${id}`),

  stats: () => api.get<StatsPayload>("/api/stats"),
  quote: () => api.get<{ quote: QuoteItem | null }>("/api/quote"),

  // Pencarian cepat lintas modul — q wajib 2..60 karakter (server menolak di luar rentang)
  search: (q: string) => api.get<{ results: SearchResults }>(`/api/search?q=${encodeURIComponent(q)}`),
};
