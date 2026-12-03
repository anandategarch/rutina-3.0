#!/usr/bin/env node
/**
 * skill-validate.mjs — validasi struktur & metadata skill Agent (deterministik).
 *
 * Dipakai oleh .claude/skills/rutina-skill-lab/ untuk mengevaluasi skill:
 *  1. SKILL.md ada dan punya YAML frontmatter valid (name + description).
 *  2. name konsisten lowercase-hyphen dan sama dengan nama folder.
 *  3. Semua file yang dirujuk relatif dari SKILL.md (references/, scripts/,
 *     evals/) benar-benar ada di repo.
 *  4. evals/evals.json (bila ada) punya struktur minimal: testCases ≥ 2
 *     dengan prompt + expected + results.status salah satu dari
 *     pass|fail|partial (atau kosong = belum dievaluasi — jujur).
 *
 * Exit codes: 0 = semua valid · 1 = ada temuan (daftar dicetak).
 * Tanpa LLM, tanpa dependensi — murni pemeriksaan struktur.
 */
import { readFile, readdir, stat } from "node:fs/promises";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const SKILLS_DIR = join(ROOT, ".claude", "skills");

const issues = [];

function parseFrontmatter(raw) {
  const m = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n/);
  if (!m) return { ok: false, fm: {} };
  const fm = {};
  let key = null;
  for (const line of m[1].split(/\r?\n/)) {
    if (/^\s/.test(line) && key) {
      fm[key] += " " + line.trim();
    } else {
      const kv = line.match(/^([A-Za-z_-]+):\s*(.*)$/);
      if (kv) {
        key = kv[1];
        fm[key] = kv[2].replace(/^['"]|['"]$/g, "").trim();
      }
    }
  }
  return { ok: true, fm };
}

async function main() {
  const skills = await readdir(SKILLS_DIR, { withFileTypes: true });
  const validated = [];

  for (const d of skills) {
    if (!d.isDirectory()) continue;
    const dir = join(SKILLS_DIR, d.name);
    const md = join(dir, "SKILL.md");
    validated.push(d.name);
    let raw;
    try {
      raw = await readFile(md, "utf8");
    } catch {
      issues.push(`[${d.name}] SKILL.md tidak ditemukan`);
      continue;
    }

    const { ok, fm } = parseFrontmatter(raw);
    if (!ok) issues.push(`[${d.name}] frontmatter YAML tidak valid/absen`);
    if (!fm.name) issues.push(`[${d.name}] frontmatter tanpa "name"`);
    if (!fm.description || fm.description.length < 40)
      issues.push(`[${d.name}] description terlalu pendek (< 40 char) — trigger tidak jelas`);
    if (fm.name && fm.name !== d.name)
      issues.push(`[${d.name}] name "${fm.name}" ≠ folder "${d.name}"`);
    if (fm.name && !/^[a-z0-9-]+$/.test(fm.name))
      issues.push(`[${d.name}] name harus lowercase-hyphen`);

    // Referensi file relatif dalam SKILL.md harus ada.
    const refs = [...raw.matchAll(/\]\((?!https?:)[^\s)]+\.(?:md|json|mjs|js|ts|sh)\)/g)];
    for (const r of refs) {
      const rel = r[0].slice(2, -1); // buang "](" dan ")"
      const p = join(dir, rel.replace(/^\.\//, ""));
      try {
        await stat(p);
      } catch {
        issues.push(`[${d.name}] rujukan rusak: ${rel}`);
      }
    }

    // evals/evals.json struktur minimal.
    const evalPath = join(dir, "evals", "evals.json");
    try {
      await stat(evalPath);
      const ev = JSON.parse(await readFile(evalPath, "utf8"));
      const cases = ev.testCases ?? [];
      if (cases.length < 2)
        issues.push(`[${d.name}] evals: < 2 test case (${cases.length})`);
      for (const tc of cases) {
        if (!tc.prompt || !tc.expected)
          issues.push(`[${d.name}] evals ${tc.id}: prompt/expected absen`);
        const st = tc.results?.status;
        if (st && !["pass", "fail", "partial", ""].includes(st))
          issues.push(`[${d.name}] evals ${tc.id}: status "${st}" tidak dikenal`);
      }
    } catch {
      /* evals opsional untuk skill lama; baru signifikan wajib punya */
    }
  }

  console.log(`Skill tervalidasi: ${validated.length} → ${validated.join(", ")}`);
  if (issues.length) {
    console.log(`\nTEMUAN (${issues.length}):`);
    for (const i of issues) console.log(`  - ${i}`);
    process.exit(1);
  }
  console.log("Semua struktur valid.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
