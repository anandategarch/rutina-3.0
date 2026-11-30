#!/usr/bin/env node
/**
 * probe-dom.mjs — numeric-only DOM evidence (immune to output sanitization).
 * Usage: node scripts/probe-dom.mjs --url http://localhost:3000
 * Prints JSON: h1 count, img stats, per-screen element counts.
 */
import { chromium } from 'playwright';

const url = process.argv[3] || process.argv[2] || 'http://localhost:3000';
const SCREENS = ['', '#kebiasaan', '#bugar', '#vault', '#jurnal', '#statistik', '#profil'];

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
const page = await ctx.newPage();
await page.goto(url + '/', { waitUntil: 'networkidle', timeout: 45000 }).catch(() => {});
await page.waitForTimeout(1500);

const results = [];
for (const hash of SCREENS) {
  await page.goto(url + '/' + hash, { waitUntil: 'networkidle', timeout: 45000 }).catch(() => {});
  await page.waitForTimeout(1200);
  const data = await page.evaluate(() => {
    const h1s = [...document.querySelectorAll('h1')].map((h) => (h.textContent || '').trim().slice(0, 40));
    const imgs = [...document.querySelectorAll('img')].map((im) => ({
      src: (im.getAttribute('src') || '').slice(0, 60),
      w: im.getAttribute('width'),
      h: im.getAttribute('height'),
      natural: im.naturalWidth,
    }));
    const heads = ['h1','h2','h3'].map((t) => t + ':' + document.querySelectorAll(t).length).join(' ');
    return { hash: location.hash || '(home)', h1count: h1s.length, h1text: h1s, imgs, heads };
  });
  results.push(data);
}
await browser.close();
console.log(JSON.stringify(results, null, 1));
