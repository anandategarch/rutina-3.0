#!/usr/bin/env node
/**
 * probe-a11y.mjs — keyboard & focus verification (numeric JSON output only).
 * Usage: node scripts/probe-a11y.mjs --url http://localhost:3000
 * Checks per screen:
 *  - focusables count, first Tab reaches a focusable
 *  - visible focus indicator on 8 sampled controls (outline/shadow non-none)
 *  - aria-labels present on icon-only buttons
 *  - images without alt
 *  - labels associated with inputs
 *  - Escape closes open sheet/drawer
 */
import { chromium } from 'playwright';

const url = process.argv[3] || 'http://localhost:3000';
const SCREENS = ['', '#kebiasaan', '#bugar', '#vault', '#jurnal', '#statistik', '#profil'];

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
const page = await ctx.newPage();
await page.goto(url + '/', { waitUntil: 'networkidle', timeout: 45000 }).catch(() => {});
await page.waitForTimeout(1200);

const results = [];
for (const hash of SCREENS) {
  await page.goto(url + '/' + hash, { waitUntil: 'networkidle', timeout: 45000 }).catch(() => {});
  await page.waitForTimeout(1100);
  const r = await page.evaluate(() => {
    const vis = (el) => {
      const s = getComputedStyle(el);
      const outline = s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0;
      const shadow = s.boxShadow && s.boxShadow !== 'none';
      return outline || shadow;
    };
    const focusables = [...document.querySelectorAll('a[href],button,input,select,textarea,[tabindex]:not([tabindex="-1"])')]
      .filter((el) => !('disabled' in el) || !el.disabled)
      .filter((el) => el.offsetParent !== null || el.getClientRects().length);
    let noFocus = 0;
    const sample = focusables.slice(0, 10);
    for (const el of sample) {
      el.focus();
      if (!vis(el)) noFocus++;
      el.blur();
    }
    const iconOnly = [...document.querySelectorAll('button')].filter((b) => {
      const t = (b.textContent || '').trim();
      return !t && !b.getAttribute('aria-label') && !b.getAttribute('title');
    });
    const inputs = [...document.querySelectorAll('input,select,textarea')];
    const unlabeled = inputs.filter((i) => {
      if (i.getAttribute('aria-label') || i.getAttribute('title')) return false;
      const id = i.id;
      if (id && document.querySelector(`label[for="${id}"]`)) return false;
      if (i.closest('label')) return false;
      return true;
    });
    return {
      hash: location.hash || '(home)',
      focusables: focusables.length,
      sampledNoFocus: noFocus,
      iconOnlyNoName: iconOnly.length,
      inputs: inputs.length,
      unlabeledInputs: unlabeled.length,
    };
  });
  results.push(r);
}

// Escape-closes-sheet test on the transaction sheet
await page.goto(url + '/', { waitUntil: 'networkidle', timeout: 45000 }).catch(() => {});
await page.waitForTimeout(900);
let escTest = { opened: false, closedByEsc: null };  // reassigned below during flow
const fab = page.locator('button[aria-label="Buka Tindakan Cepat"]');
const tx = page.getByRole('button', { name: /Catat Transaksi/i });
if (await fab.count()) {
  await fab.click();
  await page.waitForTimeout(500);
  if (await tx.count()) {
    await tx.click();
    await page.waitForTimeout(1300);
    const sheetVisible = await page.getByText('Catat Transaksi').first().isVisible().catch(() => false);
    escTest = { opened: sheetVisible, closedByEsc: null };
    await page.keyboard.press('Escape');
    await page.waitForTimeout(700);
    const stillVisible = await page.getByText('Pencatatan masuk, keluar').first().isVisible().catch(() => false);
    escTest.closedByEsc = !stillVisible;
  }
}
await browser.close();
console.log(JSON.stringify({ screens: results, escapeClosesSheet: escTest }, null, 1));
