#!/usr/bin/env node
/**
 * detector-gate.mjs — CI gate for the Impeccable deterministic detector.
 * Reads `impeccable detect --json` output; HARD findings (severity != advisory)
 * count against --max-hard (default 0). Advisories are reported, never gate.
 * Numeric-only console output (immune to output-channel sanitization).
 *
 * Usage: node scripts/detector-gate.mjs --detect detect.json [--max-hard 0]
 */
import { readFile } from 'node:fs/promises';

function parseArgs(argv) {
  const args = { maxHard: 0 };
  for (let i = 2; i < argv.length; i++) {
    if (argv[i] === '--detect') args.detect = argv[++i];
    else if (argv[i] === '--max-hard') args.maxHard = parseInt(argv[++i], 10);
  }
  return args;
}

const args = parseArgs(process.argv);
let items = [];
try {
  const raw = JSON.parse(await readFile(args.detect, 'utf8'));
  items = Array.isArray(raw) ? raw : raw.findings || [];
} catch (err) {
  console.error('detector output unreadable:', err.message);
  process.exit(1);
}

const hard = items.filter((f) => !f.advisory);
const advisories = items.filter((f) => !!f.advisory);
const fromCounts = {};
for (const f of hard) fromCounts[f.antipattern] = (fromCounts[f.antipattern] || 0) + 1;
const advisoryCounts = {};
for (const f of advisories) advisoryCounts[f.antipattern] = (advisoryCounts[f.antipattern] || 0) + 1;

console.log(JSON.stringify({ total: items.length, hard: hard.length, advisories: advisories.length, hardByRule: fromCounts, advisoryByRule: advisoryCounts, maxHard: args.maxHard }, null, 1));

if (hard.length > args.maxHard) {
  console.error('GATE FAILED: hard detector findings exceed --max-hard');
  process.exit(2);
}
console.log('GATE PASSED');
