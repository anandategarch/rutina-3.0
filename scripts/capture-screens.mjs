/**
 * capture-screens.mjs — baseline/after evidence capture for design audit.
 * Usage: node scripts/capture-screens.mjs --url http://localhost:3000 --out <dir> [--full]
 * Captures: 7 screens x viewports x themes, plus interaction states (drawer, sheet).
 * Screenshots are artifacts (gitignored via /design-audit/ pattern family).
 */
import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';

function parseArgs(argv) {
  const args = { url: 'http://localhost:3000', out: 'design-evidence', full: false, themes: 'light,dark', viewports: '390,1440' };
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--url') args.url = argv[++i];
    else if (a === '--out') args.out = argv[++i];
    else if (a === '--full') { args.full = true; args.viewports = '320,360,390,430,768,1024,1440,1920'; }
    else if (a === '--themes') args.themes = argv[++i];
    else if (a === '--viewports') { args.viewports = argv[++i]; args.full = false; }
  }
  return args;
}

const SCREENS = [
  { key: 'home', hash: '' },
  { key: 'habits', hash: '#kebiasaan' },
  { key: 'fitness', hash: '#bugar' },
  { key: 'finance', hash: '#vault' },
  { key: 'journal', hash: '#jurnal' },
  { key: 'stats', hash: '#statistik' },
  { key: 'profile', hash: '#profil' },
];

const VIEWPORTS = [
  { name: 'vp-320', width: 320, height: 640 },
  { name: 'vp-360', width: 360, height: 800 },
  { name: 'vp-390', width: 390, height: 844 },
  { name: 'vp-430', width: 430, height: 932 },
  { name: 'vp-768', width: 768, height: 1024 },
  { name: 'vp-1024', width: 1024, height: 768 },
  { name: 'vp-1440', width: 1440, height: 900 },
  { name: 'vp-1920', width: 1920, height: 1080 },
];

const args = parseArgs(process.argv);
const outDir = resolve(args.out);
await mkdir(`${outDir}/screenshots`, { recursive: true });

const vps = args.full ? VIEWPORTS : VIEWPORTS.filter((v) => args.viewports.split(',').includes(String(v.width)));
const themes = args.themes.split(',');

const browser = await chromium.launch();
const consoleErrors = [];

for (const theme of themes) {
  for (const vp of vps) {
    const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(`[${theme}/${vp.name}] ${m.text()}`); });
    page.on('pageerror', (e) => consoleErrors.push(`[${theme}/${vp.name}] pageerror: ${e.message}`));

    // Set theme via localStorage before app scripts run (next-themes reads it).
    await page.addInitScript((t) => {
      localStorage.setItem('theme', t);
    }, theme);

    for (const screen of SCREENS) {
      const url = args.url + '/' + screen.hash;
      await page.goto(url, { waitUntil: 'networkidle', timeout: 45000 }).catch(() => {});
      await page.waitForTimeout(1200);
      await page.screenshot({ path: `${outDir}/screenshots/${screen.key}-${theme}-${vp.name}.png`, fullPage: false });
      // Also capture full page scroll content for long screens at main mobile viewport
      if (vp.width === 390) {
        await page.screenshot({ path: `${outDir}/screenshots/${screen.key}-${theme}-${vp.name}-full.png`, fullPage: true });
      }
    }

    // Interaction evidence at 390px only: quick action hub drawer + a sheet
    if (vp.width === 390) {
      const url = args.url + '/';
      await page.goto(url, { waitUntil: 'networkidle', timeout: 45000 }).catch(() => {});
      await page.waitForTimeout(800);
      const fab = page.locator('button[aria-label="Buka Tindakan Cepat"]');
      if (await fab.count()) {
        await fab.click();
        await page.waitForTimeout(700);
        await page.screenshot({ path: `${outDir}/screenshots/hub-${theme}-${vp.name}.png` });
        // open the transaction sheet from the hub
        const tx = page.getByRole('button', { name: /Catat Transaksi/i });
        if (await tx.count()) {
          await tx.click();
          await page.waitForTimeout(1200);
          await page.screenshot({ path: `${outDir}/screenshots/sheet-transaction-${theme}-${vp.name}.png` });
          await page.keyboard.press('Escape');
        }
      }
    }
    await ctx.close();
  }
}
await browser.close();

console.log(`captured ${themes.length} themes x ${vps.length} viewports -> ${outDir}/screenshots`);
if (consoleErrors.length) {
  console.log(`console errors (${consoleErrors.length}):`);
  consoleErrors.slice(0, 20).forEach((e) => console.log('  ' + e));
} else {
  console.log('no console errors');
}
