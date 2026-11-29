import { db } from "@/lib/db";
import { withDbRetry, isTransientDbError } from "@/lib/rutina/db-retry";
import { classifyDbError, obsBootEvent } from "@/lib/rutina/obs";

/**
 * ensureSchema — SELF-HEAL schema database (akar insiden produksi 2026-11-29).
 *
 * BUKTI INSIDEN: produksi Vercel+Turso mengembalikan 500 deterministik pada
 * SEMUA route yang meng-await ensureBootData (home/stats/habits/profile/quote/
 * exercises/food-items) dengan Prisma P2021 "The table `main.Quote` does not
 * exist" — direproduksi lokal 100% identik. Database produksi ber-drift:
 * tabel katalog (Quote/FoodItem/Achievement/Exercise) tidak pernah dibuat
 * oleh jalur provisioning yang dipakai (turso-migrate-legacy eksplisit tidak
 * menyentuh "dictionary"; turso-sync pernah melewatkan tabel/kolom lama).
 *
 * Perbaikan permanen: aplikasi MEMPERBAIKI SENDIRI skema-nya saat boot —
 * murni ADITIF dan IDEMPOTEN:
 * 1. CREATE TABLE IF NOT EXISTS untuk semua model (DDL identik dengan hasil
 *    `prisma migrate diff --from-empty --to-schema-datamodel`).
 * 2. Diff kolom via PRAGMA table_info → ALTER TABLE ADD COLUMN untuk kolom
 *    baru pada tabel lama (kolom NOT NULL tanpa DEFAULT dilewati + dilog —
 *    keterbatasan SQLite; tak bisa ditambah aman ke tabel berisi baris).
 * 3. CREATE INDEX/UNIQUE INDEX IF NOT EXISTS.
 *
 * TIDAK ADA drop/reset/hapus data. Aman dijalankan bersamaan antar instance
 * serverless (IF NOT EXISTS + withDbRetry menyerap SQLITE_BUSY transien).
 *
 * DDL di bawah HARUS diperbarui bila prisma/schema.prisma berubah:
 *   DATABASE_URL="file:./db/local.db" bunx prisma migrate diff \
 *     --from-empty --to-schema-datamodel prisma/schema.prisma --script
 * lalu tempel hasilnya (regenerasi ini juga dijaga skenario self-heal di
 * tests/startup.spec.ts: tabel yang hilang akan dibuat ulang otomatis).
 */

const DDL_STATEMENTS = `
-- CreateTable
CREATE TABLE "Profile" (
    "id" TEXT NOT NULL PRIMARY KEY DEFAULT 'main',
    "name" TEXT NOT NULL DEFAULT 'Sahabat Rutina',
    "identityVoice" TEXT NOT NULL DEFAULT 'Aku adalah orang yang konsisten, disiplin, dan tumbuh setiap hari.',
    "dailyMissionTarget" INTEGER NOT NULL DEFAULT 4,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
-- CreateTable
CREATE TABLE "Habit" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "category" TEXT NOT NULL DEFAULT 'health',
    "icon" TEXT NOT NULL DEFAULT 'sprout',
    "color" TEXT NOT NULL DEFAULT 'emerald',
    "scheduleType" TEXT NOT NULL DEFAULT 'daily',
    "daysOfWeek" TEXT NOT NULL DEFAULT '0,1,2,3,4,5,6',
    "timeOfDay" TEXT NOT NULL DEFAULT 'anytime',
    "unitLabel" TEXT,
    "unitTarget" REAL,
    "unitStep" REAL NOT NULL DEFAULT 1,
    "reminderTime" TEXT,
    "stackAfter" TEXT,
    "archived" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
-- CreateTable
CREATE TABLE "HabitShield" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "habitId" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "HabitShield_habitId_fkey" FOREIGN KEY ("habitId") REFERENCES "Habit" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
-- CreateTable
CREATE TABLE "HabitLog" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "habitId" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'done',
    "value" REAL,
    "note" TEXT,
    CONSTRAINT "HabitLog_habitId_fkey" FOREIGN KEY ("habitId") REFERENCES "Habit" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
-- CreateTable
CREATE TABLE "Workout" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "type" TEXT NOT NULL,
    "title" TEXT,
    "date" TEXT NOT NULL,
    "startTime" TEXT,
    "durationMin" REAL NOT NULL,
    "distanceKm" REAL,
    "calories" REAL,
    "paceMin" REAL,
    "notes" TEXT,
    "strength" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
-- CreateTable
CREATE TABLE "Exercise" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "muscleGroup" TEXT NOT NULL,
    "equipment" TEXT
);
-- CreateTable
CREATE TABLE "FoodItem" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "calories" REAL NOT NULL,
    "protein" REAL,
    "carbs" REAL,
    "fat" REAL,
    "serving" TEXT
);
-- CreateTable
CREATE TABLE "FoodEntry" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "portion" TEXT,
    "calories" REAL NOT NULL,
    "protein" REAL,
    "carbs" REAL,
    "fat" REAL,
    "meal" TEXT NOT NULL DEFAULT 'lunch',
    "date" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
-- CreateTable
CREATE TABLE "CheckIn" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "date" TEXT NOT NULL,
    "mood" INTEGER,
    "energy" INTEGER,
    "soreness" INTEGER,
    "stress" INTEGER,
    "sleepHours" REAL,
    "note" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
-- CreateTable
CREATE TABLE "BodyMetric" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "date" TEXT NOT NULL,
    "weightKg" REAL,
    "hydrationGlasses" REAL
);
-- CreateTable
CREATE TABLE "Wallet" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'cash',
    "initialBalance" REAL NOT NULL DEFAULT 0,
    "color" TEXT NOT NULL DEFAULT 'teal',
    "icon" TEXT NOT NULL DEFAULT 'wallet',
    "archived" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
-- CreateTable
CREATE TABLE "Transaction" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "type" TEXT NOT NULL,
    "amount" REAL NOT NULL,
    "category" TEXT NOT NULL,
    "walletId" TEXT NOT NULL,
    "toWalletId" TEXT,
    "date" TEXT NOT NULL,
    "note" TEXT,
    "recurring" TEXT NOT NULL DEFAULT 'none',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Transaction_walletId_fkey" FOREIGN KEY ("walletId") REFERENCES "Wallet" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Transaction_toWalletId_fkey" FOREIGN KEY ("toWalletId") REFERENCES "Wallet" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
-- CreateTable
CREATE TABLE "Budget" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "category" TEXT NOT NULL,
    "monthlyLimit" REAL NOT NULL
);
-- CreateTable
CREATE TABLE "FinanceCategory" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'expense',
    "archived" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
-- CreateTable
CREATE TABLE "SavingsGoal" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "targetAmount" REAL NOT NULL,
    "currentAmount" REAL NOT NULL DEFAULT 0,
    "deadline" TEXT,
    "color" TEXT NOT NULL DEFAULT 'teal',
    "icon" TEXT NOT NULL DEFAULT 'piggy-bank',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
-- CreateTable
CREATE TABLE "JournalEntry" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "title" TEXT NOT NULL DEFAULT '',
    "content" TEXT NOT NULL,
    "folder" TEXT NOT NULL DEFAULT 'Umum',
    "mood" TEXT,
    "pinned" BOOLEAN NOT NULL DEFAULT false,
    "wordCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
-- CreateTable
CREATE TABLE "Achievement" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "key" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "icon" TEXT NOT NULL,
    "unlockedAt" TEXT
);
-- CreateTable
CREATE TABLE "Quote" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "text" TEXT NOT NULL,
    "author" TEXT NOT NULL
);
`;

const INDEX_STATEMENTS = `
CREATE INDEX IF NOT EXISTS "HabitShield_habitId_createdAt_idx" ON "HabitShield"("habitId", "createdAt");
CREATE UNIQUE INDEX IF NOT EXISTS "HabitShield_habitId_date_key" ON "HabitShield"("habitId", "date");
CREATE INDEX IF NOT EXISTS "HabitLog_date_idx" ON "HabitLog"("date");
CREATE UNIQUE INDEX IF NOT EXISTS "HabitLog_habitId_date_key" ON "HabitLog"("habitId", "date");
CREATE INDEX IF NOT EXISTS "Workout_date_idx" ON "Workout"("date");
CREATE UNIQUE INDEX IF NOT EXISTS "Exercise_name_key" ON "Exercise"("name");
CREATE INDEX IF NOT EXISTS "FoodEntry_date_idx" ON "FoodEntry"("date");
CREATE UNIQUE INDEX IF NOT EXISTS "CheckIn_date_key" ON "CheckIn"("date");
CREATE UNIQUE INDEX IF NOT EXISTS "BodyMetric_date_key" ON "BodyMetric"("date");
CREATE INDEX IF NOT EXISTS "Transaction_date_idx" ON "Transaction"("date");
CREATE INDEX IF NOT EXISTS "Transaction_walletId_idx" ON "Transaction"("walletId");
CREATE INDEX IF NOT EXISTS "Transaction_toWalletId_idx" ON "Transaction"("toWalletId");
CREATE UNIQUE INDEX IF NOT EXISTS "Budget_category_key" ON "Budget"("category");
CREATE UNIQUE INDEX IF NOT EXISTS "FinanceCategory_name_key" ON "FinanceCategory"("name");
CREATE UNIQUE INDEX IF NOT EXISTS "Achievement_key_key" ON "Achievement"("key");
CREATE UNIQUE INDEX IF NOT EXISTS "Quote_text_key" ON "Quote"("text");
`;

/** Daftar tabel wajib — dipakai juga oleh readiness check /api/health. */
export const REQUIRED_TABLES = [
  "Profile",
  "Habit",
  "HabitShield",
  "HabitLog",
  "Workout",
  "Exercise",
  "FoodItem",
  "FoodEntry",
  "CheckIn",
  "BodyMetric",
  "Wallet",
  "Transaction",
  "Budget",
  "FinanceCategory",
  "SavingsGoal",
  "JournalEntry",
  "Achievement",
  "Quote",
] as const;

/** Parse definisi kolom per tabel dari DDL (pola yang sama dengan scripts/turso-sync.ts). */
function parseTableColumns(ddl: string): Map<string, Array<{ name: string; def: string }>> {
  const out = new Map<string, Array<{ name: string; def: string }>>();
  const statements = ddl
    .split(";")
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
  for (const rawStmt of statements) {
    // Buang baris komentar ("-- CreateTable") — tanpa ini filter ^CREATE TABLE
    // gagal karena statement diawali komentar, peta kolom menjadi kosong,
    // dan self-heal diam-diam tidak membuat tabel apa pun (bug tertangkap
    // oleh skenario reproduksi lokal).
    const stmt = rawStmt
      .split("\n")
      .filter((line) => !line.trim().startsWith("--"))
      .join("\n")
      .trim();
    if (!/^CREATE TABLE/i.test(stmt)) continue;
    const m = stmt.match(/CREATE TABLE\s+"?([A-Za-z_][A-Za-z0-9_]*)"?\s*\(([\s\S]*)\)\s*$/i);
    if (!m) continue;
    const table = m[1];
    const cols: Array<{ name: string; def: string }> = [];
    for (const rawLine of m[2].split("\n")) {
      const line = rawLine.trim().replace(/,\s*$/, "");
      if (!line.startsWith('"')) continue; // baris CONSTRAINT / PRIMARY KEY tabel dilewati
      const name = line.slice(1, line.indexOf('"', 1));
      if (!name) continue;
      cols.push({ name, def: line.slice(line.indexOf('"', 1) + 1).trim() });
    }
    out.set(table, cols);
  }
  return out;
}

const TABLE_COLUMNS = parseTableColumns(DDL_STATEMENTS);

async function listExistingTables(): Promise<Set<string>> {
  const rows = await db.$queryRawUnsafe<{ name: string }[]>(
    "SELECT name FROM sqlite_master WHERE type='table'"
  );
  return new Set(rows.map((r) => String(r.name)));
}

async function ensureSchemaRun(): Promise<void> {
  const existing = await listExistingTables();

  // 1. Tabel yang belum ada → dibuat (IF NOT EXISTS menjaga keamanan konkuren).
  for (const [table] of TABLE_COLUMNS) {
    if (existing.has(table)) continue;
    const create = DDL_STATEMENTS.match(
      new RegExp(`CREATE TABLE\\s+"${table}"\\s*\\([\\s\\S]*?\\);`)
    );
    if (!create) continue;
    await withDbRetry(() =>
      db.$executeRawUnsafe(create[0].replace(/^CREATE TABLE/i, "CREATE TABLE IF NOT EXISTS"))
    );
    obsBootEvent("schema-heal:table-created", { table });
  }

  // 2. Tabel lama yang sudah ada → top-up kolom yang hilang (drift kolom).
  for (const [table, cols] of TABLE_COLUMNS) {
    if (!existing.has(table)) continue; // baru dibuat di langkah 1 — sudah lengkap
    let info: Array<{ name: string }>;
    try {
      info = await db.$queryRawUnsafe(`PRAGMA table_info("${table}")`);
    } catch {
      continue; // pragma gagal (mis. Turso row policy) — bukan fatal
    }
    const have = new Set(info.map((c) => String(c.name)));
    for (const col of cols) {
      if (have.has(col.name)) continue;
      // NOT NULL tanpa DEFAULT tidak bisa ditambah ke tabel berisi baris (SQLite) —
      // dilewati sambil dilog agar operator tahu perlu migrasi manual.
      if (/NOT NULL/i.test(col.def) && !/DEFAULT/i.test(col.def)) {
        obsBootEvent("schema-heal:column-skipped", { table, column: col.name, reason: "NOT NULL tanpa DEFAULT" });
        continue;
      }
      try {
        await db.$executeRawUnsafe(`ALTER TABLE "${table}" ADD COLUMN "${col.name}" ${col.def}`);
        obsBootEvent("schema-heal:column-added", { table, column: col.name });
      } catch (e) {
        if (isTransientDbError(e)) throw e; // biarkan retry luar menyerap
        obsBootEvent("schema-heal:column-failed", {
          table,
          column: col.name,
          errorClass: classifyDbError(e).class,
        });
      }
    }
  }

  // 3. Indeks (idempoten).
  for (const stmt of INDEX_STATEMENTS.split(";").map((s) => s.trim()).filter(Boolean)) {
    await withDbRetry(() => db.$executeRawUnsafe(stmt));
  }
}

/* ---------------- single-flight per proses + backoff kegagalan ---------------- */

const g = globalThis as unknown as {
  __rutinaSchemaEnsure?: Promise<void>;
  __rutinaSchemaEnsureFailedAt?: number;
  __rutinaSchemaOk?: boolean;
};

/** Jeda anti-hammer bila self-heal gagal (mis. token read-only): coba ulang maks 1x/menit. */
const RETRY_BACKOFF_MS = 60_000;

/**
 * Self-heal schema — single-flight per proses; sukses di-memo selamanya (murah
 * untuk request berikutnya), gagal diberi backoff 60 dtk lalu dicoba ulang.
 * TIDAK PERNAH melempar error — kegagalan dicatat (klasifikasi via obs) dan boot
 * berlanjut best-effort: route tetap melayani data yang bisa dibaca
 * (degradasi jujur, bukan data sukses palsu).
 */
export function ensureSchema(): Promise<void> {
  if (g.__rutinaSchemaOk) return Promise.resolve();
  if (g.__rutinaSchemaEnsure) return g.__rutinaSchemaEnsure;
  const failedAt = g.__rutinaSchemaEnsureFailedAt ?? 0;
  if (failedAt && Date.now() - failedAt < RETRY_BACKOFF_MS) return Promise.resolve();
  const run = ensureSchemaRun()
    .then(() => {
      g.__rutinaSchemaOk = true;
    })
    .catch((e) => {
      const { class: errorClass, code } = classifyDbError(e);
      obsBootEvent("schema-heal:failed", { errorClass, errorCode: code ?? null });
      g.__rutinaSchemaEnsureFailedAt = Date.now();
    })
    .finally(() => {
      g.__rutinaSchemaEnsure = undefined;
    });
  g.__rutinaSchemaEnsure = run;
  return run;
}
