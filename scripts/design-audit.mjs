#!/usr/bin/env node
/**
 * design-audit.mjs — standalone, MCP-free design audit.
 *
 * Diadaptasi ke Rutina 3.0 dari ui-ux-pro-max-skill (MIT):
 *   https://github.com/nextlevelbuilder/ui-ux-pro-max-skill (stack/scripts/design-audit.mjs)
 *
 * Opens a page in Chromium (Playwright), screenshots it across viewport tiers, and runs
 * heuristic checks for the most common web-design defects: horizontal overflow, unsized
 * media (CLS risk), missing focus styles, small tap targets, missing accessible names,
 * heading structure, viewport/lang meta, console errors, and an approximate text-contrast pass.
 *
 * Usage:
 *   bun run audit:design        (audit http://localhost:3000 → design-audit/)
 *   node scripts/design-audit.mjs --url http://localhost:3000 [--out audit-output]
 *   node scripts/design-audit.mjs --file ./index.html
 *
 * Notes:
 *   - Butuh paket `playwright` + browser Chromium (`bunx playwright install chromium`).
 *   - Heuristic, not a substitute for the /design-review subagent (which also judges taste,
 *     interaction flows, and edge cases). Use this in CI and for a fast local pass.
 *   - Contrast is approximate (nearest opaque background); treat as a lead, not a verdict.
 *   - Set PW_EXECUTABLE_PATH to force a specific Chromium binary if auto-detection fails.
 */
import { chromium } from 'playwright';
import { pathToFileURL } from 'node:url';
import { mkdir, writeFile, readdir, readFile } from 'node:fs/promises';
import { resolve, join, relative } from 'node:path';

// ===== Static integrity guard: bracket-arbitrary Tailwind classes =====
// The authoring environment can silently strip the two bytes "[" + "m" from
// files written by agents (observed: pt-[max(...)] became pt-ax(...)), which
// kills safe-area padding with zero visual symptom on notch-less viewports.
// This scan counts healthy vs corrupted bracket classes numerically.
const OB = String.fromCharCode(91); // "["
const SAFE_PREFIXES = [
  'pt-', 'pb-', 'pl-', 'pr-', 'top-', 'bottom-', 'left-', 'right-',
  'inset-', 'inset-x-', 'inset-y-', 'h-', 'w-', 'min-h-', 'min-w-',
  'max-h-', 'max-w-', 'mt-', 'mb-', 'ml-', 'mr-', 'mx-', 'my-',
  'p-', 'm-', 'px-', 'py-', 'gap-', 'translate-x-', 'translate-y-',
];
const SCAN_DIRS = ['src'];
const SCAN_EXTS = new Set(['.tsx', '.ts', '.css', '.mjs', '.js']);

async function walkFiles(dir, files = []) {
  const entries = await readdir(dir, { withFileTypes: true });
  for (const e of entries) {
    const full = join(dir, e.name);
    if (e.isDirectory()) await walkFiles(full, files);
    else if (SCAN_EXTS.has(extName(e.name))) files.push(full);
  }
  return files;
}
function extName(p) {
  const i = p.lastIndexOf('.');
  return i === -1 ? '' : p.slice(i);
}

export async function bracketIntegrityScan(rootDir = process.cwd()) {
  let healthy = 0;
  const corrupted = [];
  for (const dir of SCAN_DIRS) {
    let files = [];
    try {
      files = await walkFiles(resolve(rootDir, dir));
    } catch {
      continue;
    }
    for (const f of files) {
      const text = await readFile(f, 'utf8');
      for (const pref of SAFE_PREFIXES) {
        healthy += text.split(pref + OB + 'max(').length - 1;
        healthy += text.split(pref + OB + 'min(').length - 1;
        const bad = text.split(pref + 'ax(').length - 1;
        if (bad > 0) corrupted.push({ file: relative(process.cwd(), f), prefix: pref, count: bad });
      }
    }
  }
  return { healthy, corrupted };
}

const VIEWPORTS = [
  { name: 'mobile-360', width: 360, height: 800 },
  { name: 'mobile-390', width: 390, height: 844 },
  { name: 'tablet-768', width: 768, height: 1024 },
  { name: 'laptop-1024', width: 1024, height: 768 },
  { name: 'desktop-1440', width: 1440, height: 900 },
  { name: 'wide-1920', width: 1920, height: 1080 },
];

function parseArgs(argv) {
  const args = { out: 'audit-output' };
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--url') args.url = argv[++i];
    else if (a === '--file') args.file = argv[++i];
    else if (a === '--out') args.out = argv[++i];
    else if (a === '--executable') args.executable = argv[++i];
    else if (a === '--baseline') args.baseline = argv[++i];
    else if (a === '--write-baseline') args.writeBaseline = argv[++i];
  }
  if (!args.url && !args.file) {
    console.error('Provide --url <http…> or --file <path>');
    process.exit(1);
  }
  return args;
}

// Runs inside the page. Returns structured findings for the current viewport.
function inPageChecks() {
  const findings = [];
  const push = (severity, check, message, detail) =>
    findings.push({ severity, check, message, detail });

  const vw = window.innerWidth;

  // 1. Horizontal overflow
  const docW = document.documentElement.scrollWidth;
  if (docW > vw + 1) {
    const wide = [...document.querySelectorAll('*')]
      .filter((el) => el.getBoundingClientRect().right > vw + 1)
      .slice(0, 5)
      .map((el) => el.tagName.toLowerCase() + (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/)[0] : ''));
    push('high', 'horizontal-overflow', `Page is ${docW}px wide at ${vw}px viewport (horizontal scroll).`, wide.join(', '));
  }

  // 2. Unsized media (CLS risk) + missing alt
  const imgs = [...document.querySelectorAll('img')];
  const unsized = imgs.filter((im) => !im.getAttribute('width') || !im.getAttribute('height'));
  if (unsized.length) push('medium', 'unsized-media', `${unsized.length}/${imgs.length} <img> lack width/height (layout-shift risk).`);
  const noAlt = imgs.filter((im) => im.getAttribute('alt') === null);
  if (noAlt.length) push('high', 'img-alt', `${noAlt.length} <img> missing alt attribute.`);

  // 3. Tap targets (mobile only). Elements inside a [data-audit-tap-exception]
  // container are skipped when the exception is documented in docs/DESIGN.md §2
  // (mis. chip kalender 7-kolom dgn hit-area pseudo-element, WCAG 2.5.8 AA).
  if (vw <= 480) {
    const small = [...document.querySelectorAll('a,button,[role=button],input,select')]
      .filter((el) => {
        if (el.closest('[data-audit-tap-exception]')) return false;
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0 && (r.width < 44 || r.height < 44);
      });
    if (small.length) push('medium', 'tap-target', `${small.length} interactive targets < 44×44px on mobile.`);
  }

  // 4. Focus visibility (sample of focusables).
  // Disabled controls are exempt (WCAG 2.1): they cannot receive focus by
  // design, so focus() is a no-op and no visible indicator is expected.
  const focusables = [...document.querySelectorAll('a[href],button,input,select,textarea,[tabindex]:not([tabindex="-1"])')]
    .filter((el) => !('disabled' in el) || !el.disabled)
    .slice(0, 25);
  let noFocus = 0;
  for (const el of focusables) {
    el.focus();
    const s = getComputedStyle(el);
    const hasOutline = s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0;
    const hasShadow = s.boxShadow && s.boxShadow !== 'none';
    if (!hasOutline && !hasShadow) noFocus++;
    el.blur();
  }
  if (noFocus > 0) push('high', 'focus-visible', `${noFocus}/${focusables.length} sampled interactive elements show no visible focus indicator.`);

  // 5. Accessible names on controls
  const namelessBtns = [...document.querySelectorAll('button,a[href]')].filter((el) => {
    const text = (el.textContent || '').trim();
    const label = el.getAttribute('aria-label') || el.getAttribute('title');
    const hasImg = el.querySelector('img[alt]:not([alt=""]), svg[aria-label], [aria-hidden="false"]');
    return !text && !label && !hasImg;
  });
  if (namelessBtns.length) push('high', 'accessible-name', `${namelessBtns.length} buttons/links have no accessible name.`);

  // 6. Heading structure
  const h1 = document.querySelectorAll('h1');
  if (h1.length === 0) push('medium', 'headings', 'No <h1> on the page.');
  else if (h1.length > 1) push('low', 'headings', `${h1.length} <h1> elements (expected 1).`);

  // 7. Document meta
  if (!document.querySelector('meta[name=viewport]')) push('high', 'viewport-meta', 'Missing <meta name="viewport"> — mobile rendering will break.');
  if (!document.documentElement.getAttribute('lang')) push('medium', 'html-lang', 'Missing lang attribute on <html>.');

  // 8. Approximate text contrast (sampled)
  const toRgb = (c) => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(',').map((x) => parseFloat(x)); return { r: p[0], g: p[1], b: p[2], a: p[3] ?? 1 }; };
  const lum = ({ r, g, b }) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const ratio = (a, b) => { const L1 = lum(a), L2 = lum(b); return (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05); };
  const bgOf = (el) => { let n = el; while (n) { const c = toRgb(getComputedStyle(n).backgroundColor); if (c && c.a !== 0) return c; n = n.parentElement; } return { r: 255, g: 255, b: 255, a: 1 }; };
  const textEls = [...document.querySelectorAll('p,span,a,li,h1,h2,h3,h4,button,label,td')]
    .filter((el) => (el.textContent || '').trim().length > 1 && el.offsetParent !== null).slice(0, 120);
  let lowContrast = 0;
  for (const el of textEls) {
    const s = getComputedStyle(el);
    const fg = toRgb(s.color); if (!fg) continue;
    const bg = bgOf(el);
    const size = parseFloat(s.fontSize);
    const bold = parseInt(s.fontWeight, 10) >= 700;
    const large = size >= 24 || (size >= 18.66 && bold);
    const need = large ? 3 : 4.5;
    if (ratio(fg, bg) < need - 0.05) lowContrast++;
  }
  if (lowContrast > 0) push('medium', 'contrast', `~${lowContrast}/${textEls.length} sampled text nodes below WCAG AA contrast (approximate).`);

  return findings;
}

// Scroll through the full page to trigger IntersectionObserver reveals and lazy-loaded media,
// then return to top. Without this, full-page screenshots of scroll-reveal sites capture blank
// sections (content still at opacity:0) — a common false "blank section" reading.
async function autoScroll(page) {
  await page.evaluate(async () => {
    await new Promise((res) => {
      let y = 0;
      const step = Math.max(200, Math.floor(window.innerHeight * 0.8));
      const timer = setInterval(() => {
        window.scrollBy(0, step);
        y += step;
        if (y >= document.body.scrollHeight) { clearInterval(timer); res(); }
      }, 80);
    });
    window.scrollTo(0, 0);
  });
  await page.waitForTimeout(300);
}

async function launchBrowser(executable) {
  const exe = executable || process.env.PW_EXECUTABLE_PATH;
  try {
    return await chromium.launch(exe ? { executablePath: exe } : {});
  } catch {
    // Fall back to a common preinstalled path (e.g. managed CI images).
    return await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
  }
}

async function main() {
  const args = parseArgs(process.argv);
  const target = args.url || pathToFileURL(resolve(args.file)).href;
  const outDir = resolve(args.out);
  await mkdir(`${outDir}/screenshots`, { recursive: true });

  // Step 0 — static integrity guard (bracket-arbitrary classes). A corrupted
  // safe-area class is silent on notch-less viewports, so it is checked
  // numerically here rather than only in the browser pass.
  const integrity = await bracketIntegrityScan();

  const browser = await launchBrowser(args.executable);
  const consoleErrors = [];
  const results = [];

  for (const vp of VIEWPORTS) {
    const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(`[${vp.name}] ${m.text()}`); });
    page.on('pageerror', (e) => consoleErrors.push(`[${vp.name}] pageerror: ${e.message}`));
    await page.goto(target, { waitUntil: 'networkidle', timeout: 30000 }).catch(() => page.goto(target, { waitUntil: 'load', timeout: 30000 }));
    await page.waitForTimeout(400);
    await autoScroll(page);
    const shot = `screenshots/${vp.name}.png`;
    await page.screenshot({ path: `${outDir}/${shot}`, fullPage: true });
    const findings = await page.evaluate(inPageChecks);
    results.push({ vp, shot, findings });
    await ctx.close();
  }
  await browser.close();

  // Aggregate findings (dedupe by check+message, tracking which viewports hit each).
  const agg = new Map();
  for (const { vp, findings } of results) {
    for (const f of findings) {
      const key = f.check + '|' + f.message;
      if (!agg.has(key)) agg.set(key, { ...f, viewports: [] });
      agg.get(key).viewports.push(vp.name);
    }
  }
  const order = { high: 0, medium: 1, low: 2 };
  const all = [...agg.values()].sort((a, b) => order[a.severity] - order[b.severity]);

  if (integrity.corrupted.length > 0) {
    all.unshift({
      severity: 'high',
      check: 'bracket-integrity',
      message: `Corrupted bracket-arbitrary classes: safe-area/max classes lost their opening bracket bytes.`,
      detail: integrity.corrupted.map((c) => `${c.file} (${c.prefix}ax( x${c.count})`).join(', '),
      viewports: ['static-scan'],
    });
  }

  // Markdown report
  const lines = [];
  lines.push(`# Design Audit — ${target}`, '');
  lines.push(`Viewports: ${VIEWPORTS.map((v) => v.width).join(' / ')} px  ·  Heuristic pass (pair with \`/design-review\` for taste & flows).`, '');
  const counts = { high: 0, medium: 0, low: 0 };
  all.forEach((f) => counts[f.severity]++);
  lines.push(`**Findings:** ${counts.high} high · ${counts.medium} medium · ${counts.low} low`, '');
  lines.push(`**Bracket integrity:** ${integrity.healthy} healthy bracket-arbitrary classes, ${integrity.corrupted.length} corrupted`, '');
  if (consoleErrors.length) { lines.push(`**Console errors (${consoleErrors.length}):**`); consoleErrors.slice(0, 10).forEach((e) => lines.push(`- \`${e}\``)); lines.push(''); }
  for (const sev of ['high', 'medium', 'low']) {
    const group = all.filter((f) => f.severity === sev);
    if (!group.length) continue;
    lines.push(`## ${sev.toUpperCase()}`);
    for (const f of group) {
      lines.push(`- **${f.check}** — ${f.message}${f.detail ? ` _(${f.detail})_` : ''}  \n  ↳ seen at: ${f.viewports.join(', ')}`);
    }
    lines.push('');
  }
  lines.push('## Screenshots', '');
  results.forEach(({ vp, shot }) => lines.push(`- ${vp.name} (${vp.width}×${vp.height}): \`${shot}\``));
  lines.push('');

  await writeFile(`${outDir}/report.md`, lines.join('\n'), 'utf8');
  await writeFile(`${outDir}/report.json`, JSON.stringify({ target, consoleErrors, bracketIntegrity: integrity, findings: all }, null, 2), 'utf8');

  console.log(`\nAudit complete → ${outDir}/report.md`);
  console.log(`  ${counts.high} high · ${counts.medium} medium · ${counts.low} low  ·  ${consoleErrors.length} console errors`);
  console.log(`  bracket integrity: ${integrity.healthy} healthy · ${integrity.corrupted.length} corrupted`);

  // Baseline mode (CI quality gate with a committed baseline for historical
  // findings). Baseline file shape: { findings: [{ check, message }] }.
  const current = all.map((f) => ({ check: f.check, message: f.message, severity: f.severity }));
  if (args.writeBaseline) {
    await writeFile(args.writeBaseline, JSON.stringify({ generated: new Date().toISOString(), findings: current }, null, 2), 'utf8');
    console.log(`  baseline written → ${args.writeBaseline} (${current.length} findings)`);
  }
  if (args.baseline) {
    let base = { findings: [] };
    try {
      base = JSON.parse(await readFile(args.baseline, 'utf8'));
    } catch {
      console.error(`  baseline file unreadable: ${args.baseline} — treating as empty`);
    }
    const baseKeys = new Set(base.findings.map((f) => f.check + '|' + f.message));
    const newFindings = current.filter((f) => !baseKeys.has(f.check + '|' + f.message));
    const known = current.length - newFindings.length;
    console.log(`  baseline gate: ${newFindings.length} new · ${known} known (in baseline)`);
    for (const f of newFindings) console.log(`    NEW [${f.severity}] ${f.check}: ${f.message}`);
    // Gate: only NEW serious findings block. Known/historical findings never do.
    const blocking = newFindings.filter((f) => f.severity === 'high' || f.severity === 'medium');
    process.exit(blocking.length > 0 ? 2 : 0);
  }

  process.exit(counts.high > 0 ? 2 : 0);
}

main().catch((e) => { console.error(e); process.exit(1); });
