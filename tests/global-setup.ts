import { execSync } from "node:child_process";
import { closeSync, openSync, rmSync } from "node:fs";
import { createClient } from "@libsql/client";

/**
 * Global setup Playwright — menyiapkan 4 database skenario yang dipakai
 * tests/startup.spec.ts. Deterministik: file DB lama dihapus lalu dibuat
 * ulang dari schema Prisma (db push), lalu:
 *
 *  startup-baseline.db — schema lengkap + data sampling (kondisi normal).
 *  startup-empty.db    — schema lengkap, TANPA data (first visit DB kosong).
 *  startup-broken.db   — TANPA tabel katalog (Quote/FoodItem/Achievement/
 *                        Exercise) + tanpa HabitShield — replika persis
 *                        drift skema produksi Turso (akar insiden).
 *  db-notdir           — file biasa di jalur folder → DATABASE_URL
 *                        file:…/db-notdir/x.db tidak bisa dibuka (simulasi
 *                        database tidak terjangkau).
 */
const ROOT = process.cwd();
const DB_DIR = `${ROOT}/db`;

const DBs = {
  baseline: `${DB_DIR}/startup-baseline.db`,
  empty: `${DB_DIR}/startup-empty.db`,
  broken: `${DB_DIR}/startup-broken.db`,
} as const;

function run(cmd: string, env: Record<string, string>) {
  execSync(cmd, { stdio: "inherit", cwd: ROOT, env: { ...process.env, ...env } });
}

export default async function globalSetup(): Promise<void> {
  // Bersihkan artefak lama (idempoten).
  for (const db of Object.values(DBs)) {
    for (const suffix of ["", "-wal", "-shm"]) rmSync(`${db}${suffix}`, { force: true });
  }
  rmSync(`${DB_DIR}/db-notdir`, { force: true });

  // 1. Schema lengkap untuk baseline + empty (db push murni aditif dari kosong).
  run(`bunx prisma db push --skip-generate`, { DATABASE_URL: `file:${DBs.baseline}` });
  run(`bunx prisma db push --skip-generate`, { DATABASE_URL: `file:${DBs.empty}` });

  // 2. Data sampling hanya untuk baseline (seed idempoten, hanya isi tabel kosong).
  run("bun scripts/seed.ts", { DATABASE_URL: `file:${DBs.baseline}` });

  // 3. Broken DB: baseline + tabel katalog DIBUANG — replika drift produksi.
  run(`bunx prisma db push --skip-generate`, { DATABASE_URL: `file:${DBs.broken}` });
  run("bun scripts/seed.ts", { DATABASE_URL: `file:${DBs.broken}` });
  const broken = createClient({ url: `file:${DBs.broken}` });
  for (const t of ["Quote", "FoodItem", "Achievement", "Exercise", "HabitShield"]) {
    await broken.execute(`DROP TABLE IF EXISTS "${t}"`);
  }
  await broken.close();

  // 4. Jebakan "database tidak terjangkau": file biasa menghalangi path folder.
  closeSync(openSync(`${DB_DIR}/db-notdir`, "w"));
}
