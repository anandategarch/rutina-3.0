#!/usr/bin/env node
/**
 * perf-measure.mjs — harness pengukuran first-load Rutina 3.0 (Phase 1 & verifikasi).
 *
 * Mengukur dengan browser Chrome sungguhan (Playwright chromium):
 *  - Navigation start → HTML response (responseStart)
 *  - First Contentful Paint, LCP
 *  - Request pertama /api/home dimulai & selesai (resource timing)
 *  - Waktu sampai teks sapaan Beranda terlihat (first usable home)
 *  - Ukuran transfer JS awal, jumlah request awal
 *
 * Mode:
 *  --url        URL server (wajib)
 *  --runs       jumlah pengulangan (default 5) — median + p95 dilaporkan
 *  --cold       tiap run memakai context BARU (cache + localStorage kosong)
 *  --slow       throttling jaringan "Slow 3G"-ish (400kbps, 400ms RTT)
 *  --json       output JSON mentah (unt piping)
 *
 * Contoh:
 *   node scripts/perf-measure.mjs --url http://127.0.0.1:3120 --runs 5 --cold
 */
import { chromium } from "playwright";

function parseArgs(argv) {
  const args = { runs: 5, cold: false, slow: false, json: false, url: "" };
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--url") args.url = argv[++i];
    else if (a === "--runs") args.runs = Number(argv[++i]);
    else if (a === "--cold") args.cold = true;
    else if (a === "--slow") args.slow = true;
    else if (a === "--json") args.json = true;
  }
  return args;
}

const pct = (arr, p) => {
  if (arr.length === 0) return null;
  const s = [...arr].sort((a, b) => a - b);
  const idx = Math.min(s.length - 1, Math.max(0, Math.ceil((p / 100) * s.length) - 1));
  return s[idx];
};
const median = (arr) => pct(arr, 50);

async function measureOnce(browser, { url, slow }) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    ...(slow
      ? {
          // CDP network throttling dipasang via context option tidak tersedia —
          // dipasang per-page di bawah.
        }
      : {}),
  });
  const page = await context.newPage();
  const client = await context.newCDPSession(page);
  if (slow) {
    await client.send("Network.enable");
    await client.send("Network.emulateNetworkConditions", {
      offline: false,
      latency: 400, // RTT 400ms — jaringan mobile lambat
      downloadThroughput: (400 * 1024) / 8, // 400 kbps
      uploadThroughput: (400 * 1024) / 8,
    });
  }

  const apiRequests = [];
  page.on("request", (req) => {
    if (req.url().includes("/api/")) {
      apiRequests.push({
        url: new URL(req.url()).pathname,
        start: null, // diisi dari resource timing di bawah
      });
    }
  });

  const consoleErrors = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text().slice(0, 200));
  });

  // observe /api/home response timing
  let homeApiDone = null;
  page.on("response", (res) => {
    if (res.url().includes("/api/home")) {
      homeApiDone = Date.now();
    }
  });

  const navStart = Date.now();
  await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60_000 });

  // Tunggu sapaan Beranda terlihat = "first usable home"
  let greetingVisibleMs = null;
  try {
    const t0 = Date.now();
    await page.getByText(/Selamat (pagi|siang|sore|malam),/).first().waitFor({ timeout: 45_000 });
    greetingVisibleMs = Date.now() - t0;
  } catch {
    greetingVisibleMs = null;
  }

  // Beri waktu data sekunder (stats/budgets/goals) selesai
  await page.waitForTimeout(2500);

  const metrics = await page.evaluate(() => {
    const nav = performance.getEntriesByType("navigation")[0];
    const paints = performance.getEntriesByType("paint");
    const fcp = paints.find((p) => p.name === "first-contentful-paint");
    let lcp = null;
    const lcpEntries = performance.getEntriesByType("largest-contentful-paint");
    if (lcpEntries.length > 0) lcp = lcpEntries[lcpEntries.length - 1].startTime;
    const resources = performance.getEntriesByType("resource");
    const homeRes = resources.find((r) => r.name.includes("/api/home"));
    const apiRes = resources.filter((r) => r.name.includes("/api/"));
    const jsRes = resources.filter((r) => /\.(js|mjs)(\?|$)/.test(r.name));
    const jsTransfer = jsRes.reduce((a, r) => a + (r.transferSize || 0), 0);
    // Semua chunk JS termuat (proxy hidrasi: eksekusi mengikuti segera setelah
    // termuat; "terlihat + interaktif" sesungguhnya diukur greetingVisibleMs).
    const scriptLoadEndMs = jsRes.reduce((a, r) => Math.max(a, r.responseEnd), 0);
    return {
      htmlResponseMs: nav ? nav.responseStart : null,
      fcpMs: fcp ? fcp.startTime : null,
      lcpMs: lcp,
      scriptLoadEndMs,
      homeApiStartMs: homeRes ? homeRes.startTime : null,
      homeApiDurationMs: homeRes ? homeRes.duration : null,
      apiCount: apiRes.length,
      requestCount: resources.length,
      jsTransferBytes: jsTransfer,
      jsChunkCount: jsRes.length,
    };
  });

  const result = {
    totalMs: Date.now() - navStart,
    greetingVisibleMs,
    homeApiDoneMs: homeApiDone ? homeApiDone - navStart : null,
    apiRequests: apiRequests.map((r) => r.url),
    consoleErrors,
    ...metrics,
  };

  await context.close();
  return result;
}

async function main() {
  const args = parseArgs(process.argv);
  if (!args.url) {
    console.error("Butuh --url");
    process.exit(1);
  }
  const browser = await chromium.launch();
  const runs = [];
  for (let i = 0; i < args.runs; i++) {
    // --cold: browser context baru = cache kosong + localStorage kosong.
    // (context Playwright memang selalu bersih; --cold menandai mode pengukuran
    // eksplisit first-visit.)
    const r = await measureOnce(browser, args);
    runs.push(r);
    if (!args.json) {
      console.log(
        `run ${i + 1}: total=${r.totalMs}ms greeting=${r.greetingVisibleMs ?? "GAGAL"}ms ` +
          `homeApi=${r.homeApiDurationMs ? Math.round(r.homeApiDurationMs) : "?"}ms ` +
          `fcp=${r.fcpMs ? Math.round(r.fcpMs) : "?"}ms lcp=${r.lcpMs ? Math.round(r.lcpMs) : "?"}ms ` +
          `api=${r.apiCount} req=${r.requestCount} js=${(r.jsTransferBytes / 1024).toFixed(0)}KB`
      );
    }
  }
  await browser.close();

  const summary = {
    url: args.url,
    mode: args.cold ? "cold-first-visit" : "default",
    network: args.slow ? "slow-400kbps-400rtt" : "normal",
    runs: args.runs,
    p50: {
      totalMs: median(runs.map((r) => r.totalMs)),
      greetingVisibleMs: median(runs.map((r) => r.greetingVisibleMs ?? Infinity)),
      homeApiDurationMs: median(runs.map((r) => r.homeApiDurationMs ?? Infinity)),
      htmlResponseMs: median(runs.map((r) => r.htmlResponseMs ?? Infinity)),
      fcpMs: median(runs.map((r) => r.fcpMs ?? Infinity)),
      lcpMs: median(runs.map((r) => r.lcpMs ?? Infinity)),
      scriptLoadEndMs: median(runs.map((r) => r.scriptLoadEndMs ?? Infinity)),
      jsTransferBytes: median(runs.map((r) => r.jsTransferBytes)),
    },
    p95: {
      totalMs: pct(runs.map((r) => r.totalMs), 95),
      greetingVisibleMs: pct(runs.map((r) => r.greetingVisibleMs ?? Infinity), 95),
      homeApiDurationMs: pct(runs.map((r) => r.homeApiDurationMs ?? Infinity), 95),
    },
    apiRequestCount: runs[0]?.apiCount ?? 0,
    jsChunkCount: runs[0]?.jsChunkCount ?? 0,
    apiRequests: runs[0]?.apiRequests ?? [],
    consoleErrors: runs.flatMap((r) => r.consoleErrors).slice(0, 5),
    greetingFailed: runs.some((r) => r.greetingVisibleMs === null),
  };
  if (args.json) {
    console.log(JSON.stringify(summary, null, 2));
  } else {
    console.log("\n=== RINGKASAN ===");
    console.log(JSON.stringify(summary, null, 2));
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
