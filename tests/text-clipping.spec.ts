import { test, expect, type Page } from "@playwright/test";
import { bootServer, type TestServer } from "./server-helper";

/**
 * TEXT CLIPPING REGRESSION TESTS — Rutina 3.0.
 *
 * Menjaga keputusan audit teks 2026-12 (docs/DESIGN.md §8-format): label
 * semantik penting — Streak, Rata-rata, Tonase beban, Pemasukan/Pengeluaran,
 * nama bulan pada heading, judul section — WAJIB tampil utuh di seluruh
 * viewport yang didukung, light & dark, tanpa ellipsis, tanpa horizontal
 * overflow, tanpa overlap.
 *
 * Mekanisme:
 * 1. Elemen yang wajib utuh diberi penanda eksplisit `data-audit-full-label`
 *    di komponen (primitives.tsx, charts.tsx, layar). Test memeriksa SEMUA
 *    elemen berpenanda — deterministik, tidak menebak dari teks.
 * 2. Pemeriksaan per elemen: text-overflow ellipsis + scrollWidth>clientWidth,
 *    line-clamp (scrollHeight>clientHeight), clipping oleh ancestor
 *    overflow-hidden, dan overlap antar sibling.
 * 3. Pemeriksaan halaman: horizontal overflow pada <html> dan container
 *    scroll utama.
 * 4. Label chart yang memang sengaja compact (sumbu MiniBars, kolom pekan
 *    heatmap) TIDAK diberi penanda — dikecualikan secara design, sesuai
 *    klasifikasi C (dense chart labels) pada audit.
 *
 * Viewport: 320/360/375/390/430/768/1024/1440 — light & dark. Pengukuran
 * dijalankan SETELAH document.fonts.ready agar hasil tidak dipengaruhi
 * font fallback.
 */

const ROOT = process.cwd();
const DB = `file:${ROOT}/db/startup-baseline.db`;

const GREETING = /Selamat (pagi|siang|sore|malam),/;

const VIEWPORTS = [
  { width: 320, height: 640 },
  { width: 360, height: 740 },
  { width: 375, height: 720 },
  { width: 390, height: 844 },
  { width: 430, height: 932 },
  { width: 768, height: 1024 },
  { width: 1024, height: 768 },
  { width: 1440, height: 900 },
];

const SCREENS = [
  { hash: "", marker: "streak-label", name: "Beranda" },
  { hash: "#kebiasaan", marker: "section-title", name: "Kebiasaan" },
  { hash: "#bugar", marker: "fitness-metric-title", name: "Bugar" },
  { hash: "#vault", marker: "stat-label", name: "Keuangan" },
  { hash: "#jurnal", marker: "stat-label", name: "Jurnal" },
  { hash: "#statistik", marker: "month-heading", name: "Statistik" },
] as const;

const MONTHS_ID = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

/** Bulan berjalan menurut zona waktu aplikasi (Asia/Jakarta) — nama penuh ID. */
function currentMonthID(): string {
  const m = Number(
    new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Jakarta", month: "numeric" }).format(new Date())
  );
  return MONTHS_ID[m - 1];
}

interface ClipIssue {
  kind: "ellipsis" | "clipped" | "line-clamp" | "parent-clip" | "overlap" | "page-overflow";
  where: string;
  detail: string;
}

/** Audit DOM: semua elemen berpenanda wajib utuh + halaman tanpa overflow horizontal. */
async function auditClipping(page: Page, screen: string): Promise<ClipIssue[]> {
  return page.evaluate((screenName: string): ClipIssue[] => {
    const issues: ClipIssue[] = [];
    const where = (el: Element) =>
      `${screenName} · [${(el as HTMLElement).dataset.auditFullLabel}] "${(el.textContent ?? "").trim().slice(0, 32)}"`;

    const OVERFLOW_TYPES = new Set(["hidden", "clip", "auto", "scroll"]);

    const rects = new Map<Element, DOMRect>();
    const rectOf = (el: Element) => {
      let r = rects.get(el);
      if (!r) {
        r = el.getBoundingClientRect();
        rects.set(el, r);
      }
      return r;
    };

    for (const el of Array.from(document.querySelectorAll<HTMLElement>("[data-audit-full-label]"))) {
      const cs = getComputedStyle(el);
      // Elemen di dalam container disembunyikan (mis. rincian bulanan tertutup) — bukan temuan.
      if (!el.offsetParent && cs.position !== "fixed") continue;
      if ((el.textContent ?? "").trim() === "") continue;

      // 1. Ellipsis: konten melebihi kotak + text-overflow ellipsis.
      if (el.scrollWidth > el.clientWidth + 1 && cs.textOverflow === "ellipsis") {
        issues.push({
          kind: "ellipsis",
          where: where(el),
          detail: `scrollWidth ${el.scrollWidth} > clientWidth ${el.clientWidth} — teks terpotong "…"`,
        });
      }
      // 2. Clipping tersembunyi (overflow non-ellipsis).
      if (el.scrollWidth > el.clientWidth + 2 && cs.overflowX === "hidden") {
        issues.push({
          kind: "clipped",
          where: where(el),
          detail: `overflow-x hidden memotong ${el.scrollWidth - el.clientWidth}px konten`,
        });
      }
      // 3. Line-clamp: konten vertikal terpotong.
      const clamp = cs.getPropertyValue("-webkit-line-clamp").trim();
      if (clamp && clamp !== "none" && el.scrollHeight > el.clientHeight + 2) {
        issues.push({
          kind: "line-clamp",
          where: where(el),
          detail: `line-clamp ${clamp} memotong ${el.scrollHeight - el.clientHeight}px vertikal`,
        });
      }
      // 4. Dipotong ancestor overflow-hidden (judul & action dalam baris sama).
      let ancestor: HTMLElement | null = el.parentElement;
      for (let depth = 0; ancestor && depth < 8; depth++) {
        const acs = getComputedStyle(ancestor);
        if (
          OVERFLOW_TYPES.has(acs.overflowX) &&
          acs.overflowX !== "visible" &&
          // container scroll aplikasi dikecualikan — ia memang bergulir horizontal? Tidak:
          // shell memakai overflow-x-hidden, jadi ini justru penting. Lewati hanya bila
          // elemen benar-benar keluar dari rect ancestor.
          rectOf(el).right > rectOf(ancestor).right + 1.5
        ) {
          issues.push({
            kind: "parent-clip",
            where: where(el),
            detail: `dipotong ancestor overflow-x=${acs.overflowX} sebesar ${Math.round(rectOf(el).right - rectOf(ancestor).right)}px`,
          });
          break;
        }
        ancestor = ancestor.parentElement;
      }
      // 5. Overlap dengan sibling langsung (badge menimpa label, dsb.).
      const elRect = rectOf(el);
      for (const sib of Array.from(el.parentElement?.children ?? [])) {
        if (sib === el || sib.contains(el) || el.contains(sib)) continue;
        const s = rectOf(sib);
        const ix = Math.min(elRect.right, s.right) - Math.max(elRect.left, s.left);
        const iy = Math.min(elRect.bottom, s.bottom) - Math.max(elRect.top, s.top);
        if (ix > 2 && iy > 2) {
          issues.push({
            kind: "overlap",
            where: where(el),
            detail: `overlap ${Math.round(ix)}×${Math.round(iy)}px dengan sibling <${sib.tagName.toLowerCase()}>`,
          });
        }
      }
    }

    // 6. Horizontal overflow halaman & container scroll utama.
    if (document.documentElement.scrollWidth > window.innerWidth + 1) {
      issues.push({
        kind: "page-overflow",
        where: `${screenName} · <html>`,
        detail: `scrollWidth ${document.documentElement.scrollWidth} > viewport ${window.innerWidth}`,
      });
    }
    const shell = document.querySelector<HTMLElement>('div[class*="max-w-[512px]"]');
    if (shell && shell.scrollWidth > shell.clientWidth + 1) {
      issues.push({
        kind: "page-overflow",
        where: `${screenName} · shell scroll utama`,
        detail: `scrollWidth ${shell.scrollWidth} > clientWidth ${shell.clientWidth} (overflow-x-hidden memotong konten)`,
      });
    }
    return issues;
  }, screen);
}

/** Navigasi SPA via hash + popstate (mekanisme sinkron store di app-shell). */
async function gotoScreen(page: Page, hash: string, waitMarker: string) {
  await page.evaluate((h) => {
    window.location.hash = h;
    window.dispatchEvent(new PopStateEvent("popstate"));
  }, hash);
  await page
    .locator(`[data-audit-full-label="${waitMarker}"]`)
    .first()
    .waitFor({ state: "visible", timeout: 20_000 });
  // Beri waktu data TanStack Query selesai & layout settle sebelum pengukuran.
  await page.waitForTimeout(400);
  await page.evaluate(() => document.fonts.ready);
}

test.describe("Regresi text-clipping — label semantik wajib utuh", () => {
  let server: TestServer;
  test.beforeAll(async () => {
    server = await bootServer(3140, DB);
  });
  test.afterAll(async () => {
    await server?.stop();
  });

  for (const theme of ["light", "dark"] as const) {
    for (const vp of VIEWPORTS) {
      test(`${theme} · ${vp.width}px — 6 layar tanpa clipping`, async ({ browser }) => {
        test.setTimeout(180_000);
        const context = await browser.newContext({ viewport: vp });
        await context.addInitScript((t) => window.localStorage.setItem("theme", t), theme);
        const page = await context.newPage();
        const allIssues: ClipIssue[] = [];

        await page.goto(server.url, { waitUntil: "domcontentloaded" });
        await expect(page.getByText(GREETING).first()).toBeVisible({ timeout: 45_000 });
        await page.evaluate(() => document.fonts.ready);
        await expect(page.locator('[data-audit-full-label="streak-label"]')).toHaveText("Streak");

        for (const s of SCREENS) {
          if (s.hash) await gotoScreen(page, s.hash, s.marker);
          const issues = await auditClipping(page, s.name);
          allIssues.push(...issues);
        }

        if (allIssues.length > 0) {
          const report = allIssues.map((i) => `[${i.kind}] ${i.where} — ${i.detail}`).join("\n");
          throw new Error(`Text clipping ditemukan pada ${theme} ${vp.width}px:\n${report}`);
        }
        await context.close();
      });
    }
  }

  test("label kunci tampil dengan teks yang benar (320px, light)", async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 320, height: 640 } });
    const page = await context.newPage();
    await page.goto(server.url, { waitUntil: "domcontentloaded" });
    await expect(page.getByText(GREETING).first()).toBeVisible({ timeout: 45_000 });
    await page.evaluate(() => document.fonts.ready);

    // Beranda: Streak utuh.
    await expect(page.locator('[data-audit-full-label="streak-label"]')).toHaveText("Streak");

    // Daily Focus Hero: judul + pesan kontekstual utuh (marker temuan audit
    // PR#4-F — label hero kini ikut sweep viewport di atas).
    await expect(page.locator('[data-audit-full-label="hero-title"]')).toHaveText("Fokus Hari Ini");
    await expect(page.locator('[data-audit-full-label="hero-message"]')).toBeVisible();
    await expect(page.locator('[data-audit-full-label="hero-submessage"]')).toBeVisible();

    // Bugar: Tonase beban — bukan "Tonase beb…".
    await gotoScreen(page, "#bugar", "fitness-metric-title");
    await expect(
      page.locator('[data-audit-full-label="fitness-metric-title"]', { hasText: "Tonase beban" })
    ).toHaveCount(1);
    await expect(page.getByText("Jarak kardio", { exact: true })).toBeVisible();
    await expect(
      page.locator('[data-audit-full-label="fitness-metric-title"]', { hasText: "Kalori" })
    ).toHaveCount(1);

    // Jurnal: Rata-rata — bukan "RATA-R…".
    await gotoScreen(page, "#jurnal", "stat-label");
    await expect(page.locator('[data-audit-full-label="stat-label"]', { hasText: "Rata-rata" })).toHaveCount(1);

    // Keuangan: legend Pemasukan & Pengeluaran + StatTile sub utuh.
    await gotoScreen(page, "#vault", "stat-label");
    await expect(page.getByText("Pemasukan bulan ini", { exact: true })).toBeVisible();
    await expect(page.getByText("Pengeluaran bulan ini", { exact: true })).toBeVisible();
    const legend = page.locator('[data-audit-full-label="chart-legend"]');
    if ((await legend.count()) > 0) {
      await expect(legend.first()).toContainText("Pemasukan");
      await expect(legend.first()).toContainText("Pengeluaran");
    }

    // Statistik: heading bulan = nama PENUH bulan berjalan (bukan "Nov…").
    await gotoScreen(page, "#statistik", "month-heading");
    const bulan = currentMonthID();
    await expect(page.locator('[data-audit-full-label="month-heading"]').first()).toHaveText(bulan);
    await expect(page.getByText("Kalender Misi Bulan Ini")).toBeVisible();

    // Jurnal: heading kalender bulan penuh + tahun.
    await gotoScreen(page, "#jurnal", "stat-label");
    const headingJurnal = page.locator('[data-audit-full-label="month-heading"]').first();
    await expect(headingJurnal).toContainText(bulan);

    // SectionCard dengan action: judul utuh ("Kalender Misi Bulan Ini" + action bulan).
    await gotoScreen(page, "#statistik", "month-heading");
    const judul = page.locator('[data-audit-full-label="section-title"]', { hasText: "Kalender Misi" });
    await expect(judul).toHaveText("Kalender Misi Bulan Ini");

    await context.close();
  });

  test("judul section panjang membungkus (bukan ellipsis) saat ada action (320px)", async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 320, height: 640 } });
    const page = await context.newPage();
    await page.goto(server.url, { waitUntil: "domcontentloaded" });
    await expect(page.getByText(GREETING).first()).toBeVisible({ timeout: 45_000 });
    await page.evaluate(() => document.fonts.ready);
    await gotoScreen(page, "#statistik", "month-heading");

    const judul = page.locator('[data-audit-full-label="section-title"]', { hasText: "Kalender Misi" });
    await expect(judul).toHaveText("Kalender Misi Bulan Ini");
    const metrics = await judul.evaluate((el) => ({
      scrollW: el.scrollWidth,
      clientW: el.clientWidth,
      clientH: el.clientHeight,
      lineH: parseFloat(getComputedStyle(el).lineHeight) || 20,
      ellipsis: getComputedStyle(el).textOverflow,
    }));
    expect(metrics.scrollW, "judul tidak boleh melebihi kotak (ellipsis)").toBeLessThanOrEqual(metrics.clientW + 1);
    expect(metrics.clientH, "judul boleh membungkus maksimal 2 baris").toBeLessThanOrEqual(metrics.lineH * 2.6);
    await context.close();
  });
});
