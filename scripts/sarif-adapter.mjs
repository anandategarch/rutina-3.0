#!/usr/bin/env node
/**
 * sarif-adapter.mjs — merge design-audit report.json + impeccable detect JSON
 * into one SARIF 2.1.0 file for GitHub code scanning (optional upload).
 *
 * Usage:
 *   node scripts/sarif-adapter.mjs --audit design-audit/report.json \
 *     --detect detect.json --out design-audit/report.sarif.json
 * Either input may be omitted.
 */
import { readFile, writeFile } from 'node:fs/promises';

function parseArgs(argv) {
  const args = {};
  for (let i = 2; i < argv.length; i++) {
    if (argv[i] === '--audit') args.audit = argv[++i];
    else if (argv[i] === '--detect') args.detect = argv[++i];
    else if (argv[i] === '--out') args.out = argv[++i];
  }
  return args;
}

const args = parseArgs(process.argv);

function severityToLevel(sev) {
  if (sev === 'high') return 'error';
  if (sev === 'medium' || sev === 'warning') return 'warning';
  return 'note';
}

const rules = [];
const results = [];
function addRule(id) {
  let idx = rules.findIndex((r) => r.id === id);
  if (idx === -1) {
    rules.push({ id });
    idx = rules.length - 1;
  }
  return idx;
}
function addResult(ruleId, level, message, file, line) {
  results.push({
    ruleId,
    ruleIndex: addRule(ruleId),
    level,
    message: { text: message },
    locations: file
      ? [
          {
            physicalLocation: {
              artifactLocation: { uri: file.replace(/^\/?repo\//, '').replace(/^\//, '') },
              region: line && line > 0 ? { startLine: line } : undefined,
            },
          },
        ]
      : [],
  });
}

if (args.audit) {
  const audit = JSON.parse(await readFile(args.audit, 'utf8'));
  for (const f of audit.findings || []) {
    addResult('design-audit/' + f.check, severityToLevel(f.severity), `${f.message}${f.detail ? ` (${f.detail})` : ''}`, 'src', 0);
  }
}
if (args.detect) {
  let detect = JSON.parse(await readFile(args.detect, 'utf8'));
  if (!Array.isArray(detect)) detect = detect.findings || [];
  for (const f of detect) {
    if (f.advisory) continue; // advisories are informational only
    const file = (f.file || '').replace(/^.*?src\//, 'src/');
    addResult('impeccable/' + f.antipattern, severityToLevel(f.severity), f.name || f.antipattern, file, f.line || 0);
  }
}

const sarif = {
  $schema: 'https://raw.githubusercontent.com/oasis-tcs/sarif-spec/master/Schemata/sarif-schema-2.1.0.json',
  version: '2.1.0',
  runs: [
    {
      tool: {
        driver: {
          name: 'Rutina Design Audit',
          informationUri: 'https://github.com/anandategarch/rutina-3.0',
          rules,
        },
      },
      results,
    },
  ],
};

await writeFile(args.out || 'report.sarif.json', JSON.stringify(sarif, null, 2), 'utf8');
console.log(`SARIF written → ${args.out || 'report.sarif.json'} (${results.length} results, ${rules.length} rules)`);
