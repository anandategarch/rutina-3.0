import { db } from "@/lib/db";
import { withDbRetry, isTransientDbError } from "@/lib/rutina/db-retry";
import { classifyDbError, obsBootEvent } from "@/lib/rutina/obs";

/**
 * ensureSchema — SELF-HEAL schema database (akar insiden produksi 2026-11-29).
 *
 * SEJARAH (versi lama, commit 8df8ae5): verifikasi skema melakukan
 *   1× SELECT sqlite_master + hingga 18× PRAGMA table_info BERURUTAN
 *   + 16× CREATE INDEX IF NOT EXISTS BERURUTAN
 * = ±35 round-trip database SEKALI per instance server baru — PADAHAL database
 * sehat. Di Turso (latensi ±40-80ms/round-trip) itu 1.5–2.8 DETIK overhead
 * murni pada setiap cold start serverless sebelum data pengguna bisa dibaca.
 * Terbukti di produksi: /api/home warm = 2.9 dtk (58 query total, 37 di
 * antaranya overhead), cold = 9.8 dtk.
 *
 * Desain baru (perf/critical-first-load):
 * 1. FAST-PATH SATU QUERY — `SELECT type, name, sql FROM sqlite_master` sekali
 *    round-trip mengembalikan SELURUH tabel + indeks + teks CREATE TABLE.
 *    Kolom aktual di-parse dari teks DDL tersimpan (SQLite selalu memutakhirkan
 *    teks ini saat ALTER TABLE ADD COLUMN). Verifikasi ini MEMBEDAI:
 *    tabel hilang / kolom hilang / indeks hilang — dan TIDAK PERNAH menyatakan
 *    sehat bila masih ada yang hilang (tidak ada "versi skema" yang bisa basi).
 * 2. DDL hanya untuk yang BENAR-BENAR hilang (tabel → kolom → indeks), murni
 *    aditif + idempoten, diakhiri verifikasi ulang yang jujur.
 * 3. Database sehat = 1 query total per proses (memoized selamanya).
 * 4. Kemampuan self-heal drift P2021 PERTAHAN penuh (lihat tests/startup.spec.ts
 *    skenario 3: tabel katalog dibuang → dibuat ulang otomatis).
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

/**
 * Parse daftar kolom dari SATU statement CREATE TABLE.
 * Dipakai untuk dua sumber: teks DDL ekspektasi (konstanta di file ini) dan
 * teks `sql` aktual dari sqlite_master (SQLite memutakhirkan teks tersebut
 * setiap ALTER TABLE ADD COLUMN, jadi parsing nama kolom tetap akurat).
 * Tahan format multi-baris (Prisma/DDL kita) maupun satu-baris: pemisah kolom
 * adalah KOMA LEVEL-TERATAS (sadat tanda kutip "…", '…', dan kurung bersarang).
 * Mengembalikan null bila format tidak dikenali (→ fallback PRAGMA).
 */
function parseColumnsFromCreateTable(stmt: string): Array<{ name: string; def: string }> | null {
  const clean = stmt
    .split("\n")
    .filter((line) => !line.trim().startsWith("--"))
    .join("\n")
    .trim();
  const m = clean.match(
    /^CREATE TABLE\s+(?:IF NOT EXISTS\s+)?"?([A-Za-z_][A-Za-z0-9_]*)"?\s*\(([\s\S]*)\)\s*$/i
  );
  if (!m) return null;

  // Split isi kurung terluar pada koma level-0.
  const parts: string[] = [];
  let depth = 0;
  let quote: '"' | "'" | null = null;
  let current = "";
  for (const ch of m[2]) {
    if (quote) {
      current += ch;
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      current += ch;
      continue;
    }
    if (ch === "(") depth++;
    if (ch === ")") depth--;
    if (ch === "," && depth === 0) {
      parts.push(current);
      current = "";
      continue;
    }
    current += ch;
  }
  if (current.trim()) parts.push(current);

  const cols: Array<{ name: string; def: string }> = [];
  for (const rawPart of parts) {
    const part = rawPart.trim().replace(/,\s*$/, "").trim();
    if (!part.startsWith('"')) continue; // CONSTRAINT / PRIMARY KEY tabel dilewati
    const endQuote = part.indexOf('"', 1);
    const name = part.slice(1, endQuote);
    if (!name) continue;
    cols.push({ name, def: part.slice(endQuote + 1).trim() });
  }
  return cols;
}

/** Parse definisi kolom per tabel dari skrip DDL multi-statement. */
function parseTableColumns(ddl: string): Map<string, Array<{ name: string; def: string }>> {
  const out = new Map<string, Array<{ name: string; def: string }>>();
  const statements = ddl
    .split(";")
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
  for (const rawStmt of statements) {
    const cols = parseColumnsFromCreateTable(rawStmt);
    if (!cols) continue;
    const m = rawStmt.match(/CREATE TABLE\s+"?([A-Za-z_][A-Za-z0-9_]*)"?\s*\(/i);
    if (m) out.set(m[1], cols);
  }
  return out;
}

const TABLE_COLUMNS = parseTableColumns(DDL_STATEMENTS);

/** Peta nama indeks → statement CREATE INDEX lengkap. */
const INDEX_BY_NAME = new Map<string, string>(
  INDEX_STATEMENTS.split(";")
    .map((s) => s.trim())
    .filter(Boolean)
    .map((stmt) => {
      const m = stmt.match(/CREATE\s+(?:UNIQUE\s+)?INDEX\s+IF NOT EXISTS\s+"?([A-Za-z_][A-Za-z0-9_]*)"?\s+ON/i);
      return m ? [m[1], stmt] : null;
    })
    .filter((x): x is [string, string] => x !== null)
);

/** Statement CREATE TABLE lengkap untuk tabel tertentu. */
const CREATE_BY_TABLE = new Map<string, string>(
  DDL_STATEMENTS.split(/;\s*\n/)
    .map((s) => s.trim())
    .filter((s) => /^--\s*CreateTable[\s\S]*CREATE TABLE/i.test(s))
    .map((stmt) => {
      const m = stmt.match(/CREATE TABLE\s+"?([A-Za-z_][A-Za-z0-9_]*)"?\s*\(/i);
      return m ? [m[1], stmt.replace(/^--.*$/gm, "").trim()] : null;
    })
    .filter((x): x is [string, string] => x !== null)
);

/* ---------------- inspeksi skema: SATU round-trip ---------------- */

/** Kondisi skema aktual hasil inspeksi — tidak pernah "sehat palsu". */
export interface SchemaReadiness {
  /** Tabel wajib yang belum ada. */
  missingTables: string[];
  /** Kolom wajib yang belum ada (tabel ada, kolomnya tidak). */
  missingColumns: Array<{ table: string; column: string }>;
  /** Indeks wajib yang belum ada. */
  missingIndexes: string[];
  /** true hanya bila ketiganya kosong. */
  healthy: boolean;
}

async function columnsOf(table: string, sql: string | null): Promise<Set<string>> {
  const parsed = sql ? parseColumnsFromCreateTable(sql) : null;
  if (parsed) return new Set(parsed.map((c) => c.name));
  // Format teks tidak dikenali (mis. DDL buatan tool lain) — fallback akurat:
  // PRAGMA table_info khusus tabel ini (jarang terjadi, hanya tabel tsb).
  try {
    const info = await db.$queryRawUnsafe<{ name: string }[]>(`PRAGMA table_info("${table}")`);
    return new Set(info.map((c) => String(c.name)));
  } catch {
    return new Set(); // pragma ditolak → anggap kosong (dilaporkan sebagai gap)
  }
}

/**
 * Baca kondisi skema dalam SATU query (sqlite_master mengembalikan seluruh
 * tabel + indeks + teks DDL-nya). Murni baca — tanpa efek samping, aman untuk
 * /api/health dan uptime monitor.
 */
export async function readSchemaReadiness(): Promise<SchemaReadiness> {
  const rows = await db.$queryRawUnsafe<{ type: string; name: string; sql: string | null }[]>(
    "SELECT type, name, sql FROM sqlite_master WHERE type IN ('table','index')"
  );
  const tableSql = new Map<string, string | null>();
  const indexNames = new Set<string>();
  for (const r of rows) {
    if (r.type === "table") tableSql.set(r.name, r.sql);
    else indexNames.add(r.name);
  }

  const missingTables: string[] = [];
  const missingColumns: Array<{ table: string; column: string }> = [];
  for (const [table, expectedCols] of TABLE_COLUMNS) {
    if (!tableSql.has(table)) {
      missingTables.push(table);
      continue;
    }
    // Perlu kolom aktual → hanya untuk tabel yang ada (parse lokal, PRAGMA fallback).
    const actual = await columnsOf(table, tableSql.get(table) ?? null);
    for (const col of expectedCols) {
      if (!actual.has(col.name)) missingColumns.push({ table, column: col.name });
    }
  }
  const missingIndexes = Array.from(INDEX_BY_NAME.keys()).filter((n) => !indexNames.has(n));

  return {
    missingTables,
    missingColumns,
    missingIndexes,
    healthy: missingTables.length === 0 && missingColumns.length === 0 && missingIndexes.length === 0,
  };
}

/** Jalankan DDL untuk tabel/kolom/indeks yang hilang saja. */
async function repairSchema(gap: SchemaReadiness): Promise<void> {
  // 1. Tabel yang belum ada → dibuat (IF NOT EXISTS menjaga keamanan konkuren).
  const created = new Set<string>();
  for (const table of gap.missingTables) {
    const create = CREATE_BY_TABLE.get(table);
    if (!create) continue;
    await withDbRetry(() =>
      db.$executeRawUnsafe(create.replace(/^CREATE TABLE/i, "CREATE TABLE IF NOT EXISTS"))
    );
    created.add(table);
    obsBootEvent("schema-heal:table-created", { table });
  }

  // 2. Tabel lama yang sudah ada → top-up kolom yang hilang (drift kolom).
  //    Kolom milik tabel yang baru dibuat sudah lengkap oleh DDL.
  for (const { table, column } of gap.missingColumns) {
    if (created.has(table)) continue;
    const expected = TABLE_COLUMNS.get(table)?.find((c) => c.name === column);
    if (!expected) continue;
    // NOT NULL tanpa DEFAULT tidak bisa ditambah ke tabel berisi baris (SQLite) —
    // dilewati sambil dilog agar operator tahu perlu migrasi manual.
    if (/NOT NULL/i.test(expected.def) && !/DEFAULT/i.test(expected.def)) {
      obsBootEvent("schema-heal:column-skipped", {
        table,
        column,
        reason: "NOT NULL tanpa DEFAULT",
      });
      continue;
    }
    try {
      await db.$executeRawUnsafe(`ALTER TABLE "${table}" ADD COLUMN "${column}" ${expected.def}`);
      obsBootEvent("schema-heal:column-added", { table, column });
    } catch (e) {
      if (isTransientDbError(e)) throw e; // biarkan retry luar menyerap
      obsBootEvent("schema-heal:column-failed", {
        table,
        column,
        errorClass: classifyDbError(e).class,
      });
    }
  }

  // 3. Indeks — HANYA yang benar-benar hilang (bukan 16× tiap boot seperti dulu).
  for (const name of gap.missingIndexes) {
    const stmt = INDEX_BY_NAME.get(name);
    if (!stmt) continue;
    await withDbRetry(() => db.$executeRawUnsafe(stmt));
  }
}

async function ensureSchemaRun(): Promise<void> {
  const gap = await readSchemaReadiness();
  if (gap.healthy) return; // ← FAST-PATH: database sehat = total 1 query.

  obsBootEvent("schema-heal:needed", {
    tables: gap.missingTables.length,
    columns: gap.missingColumns.length,
    indexes: gap.missingIndexes.length,
  });
  await repairSchema(gap);

  // Verifikasi ulang — hasil heal dilaporkan JUJUR (gap tersisa tetap
  // tercatat, tidak pernah disembunyikan).
  const after = await readSchemaReadiness();
  if (after.healthy) {
    obsBootEvent("schema-heal:repaired", {});
  } else {
    obsBootEvent("schema-heal:remaining", {
      tables: after.missingTables,
      columns: after.missingColumns.map((c) => `${c.table}.${c.column}`),
      indexes: after.missingIndexes,
    });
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
