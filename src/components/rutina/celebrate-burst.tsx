"use client";

/**
 * Celebrasi burst — semburan partikel daun & titik berwarna modul saat momen
 * besar tercapai (semua misi hari ini tuntas, stempel streak baru, Tutup Hari
 * emas, piala baru terbuka). Satu-satunya tempat anime.js dipakai (permintaan
 * eksplisit pengguna: "mau animasi: css, motion.dev, anime.js").
 *
 * Kenapa anime.js di sini: burst = 16 partikel DOM dengan timeline paralel
 * per-partikel (sudut, radius, rotasi, jatuh, pudar berbeda-beda) — penulisan
 * keyframes manual per partikel di framer-motion membuat komponen menggembung;
 * `animate()` anime.js v5 menghemat kode tanpa menambah bundel jalur startup
 * (modul di-import DINAMIS hanya pada momen celebrasi pertama).
 *
 * Aturan yang dipatuhi:
 * - transform/opacity saja — tidak ada layout animasi (craft-floor).
 * - prefers-reduced-motion → burst dilewati total (bukan sekadar dipersingkat).
 * - Maksimal 1 burst bersamaan; partikel dibersihkan dari DOM setelah selesai.
 * - pointer-events-none + aria-hidden: murni dekoratif, tak mengganggu SR.
 */

type BurstOptions = {
  /** Titik asal dalam piksel viewport; default pusat-atas (focal point hero). */
  x?: number;
  y?: number;
};

let burstRunning = false;

// Palet partikel — token modul app (garden utama, aksen gold/studio/vault).
const INK_COLORS = ["#315b48", "#315b48", "#315b48", "#c19a3d", "#7c8b57", "#8a6d4e"];

/** Satu daun kecil (path sama dengan ranting SavePop — satu bahasa botani). */
function leafSvg(color: string, size: number): HTMLElement {
  const wrap = document.createElement("span");
  wrap.style.cssText = "position:absolute;left:0;top:0;will-change:transform,opacity;";
  wrap.innerHTML =
    '<svg width="' + size + '" height="' + size + '" viewBox="0 0 24 24" fill="none" aria-hidden="true">' +
    '<path d="M5 19.5C8.5 13 13.5 8.5 19.5 6" stroke="' + color + '" stroke-width="1.8" stroke-linecap="round"/>' +
    '<path d="M19.5 6c-4 .4-6.4 2-7.9 4.5 2.5-.5 5.4-1.4 7.9-4.5z" fill="' + color + '" fill-opacity="0.85"/>' +
    "</svg>";
  return wrap;
}

function dotEl(color: string, size: number): HTMLElement {
  const dot = document.createElement("span");
  dot.style.cssText =
    "position:absolute;left:0;top:0;border-radius:9999px;background:" +
    color +
    ";width:" + size + "px;height:" + size + "px;will-change:transform,opacity;";
  return dot;
}

export async function burstCelebration(opts?: BurstOptions): Promise<void> {
  if (typeof window === "undefined") return;
  if (burstRunning) return;
  // Hormati preferensi gerak pengguna (non-negotiable craft-floor).
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  burstRunning = true;
  const done = () => {
    burstRunning = false;
  };

  try {
    // Lazy: chunk anime.js (~10 KB gzip) baru diunduh pada celebrasi pertama.
    const { animate, utils } = await import("animejs");

    const layer = document.createElement("div");
    layer.setAttribute("aria-hidden", "true");
    layer.style.cssText =
      "position:fixed;inset:0;pointer-events:none;z-index:79;overflow:hidden;";
    document.body.appendChild(layer);

    const x = opts?.x ?? window.innerWidth / 2;
    const y = opts?.y ?? window.innerHeight * 0.36;

    const COUNT = 16;
    const MAX_MS = 1150;
    const particles: HTMLElement[] = [];

    for (let i = 0; i < COUNT; i++) {
      const isLeaf = i % 2 === 0;
      const color = INK_COLORS[i % INK_COLORS.length];
      const el = isLeaf ? leafSvg(color, utils.random(9, 13)) : dotEl(color, utils.random(4, 7));
      el.style.transform = `translate(${x}px, ${y}px)`;
      layer.appendChild(el);
      particles.push(el);

      // Sudut menyebar ke atas sisi kiri-kanan (gelembung), radius bervariasi.
      const angle = (-90 + utils.random(-72, 72)) * (Math.PI / 180);
      const radius = utils.random(64, 168);
      const dx = Math.cos(angle) * radius;
      const dy = Math.sin(angle) * radius + utils.random(18, 46); // sedikit jatuh di akhir
      const dur = utils.random(720, 1080);
      const spin = utils.random(-220, 220);

      animate(el, {
        translateX: [{ from: x, to: x + dx, duration: dur * 0.62, ease: "out(3)" }, { to: x + dx * 1.22, duration: dur * 0.38, ease: "in(2)" }],
        translateY: [{ from: y, to: y + dy, duration: dur * 0.62, ease: "out(3)" }, { to: y + dy + utils.random(26, 64), duration: dur * 0.38, ease: "in(2)" }],
        rotate: { from: utils.random(-40, 40), to: spin, duration: dur, ease: "out(2)" },
        scale: [{ from: 0.25, to: utils.random(0.9, 1.15), duration: dur * 0.3, ease: "out(3)" }, { to: 0.8, duration: dur * 0.7, ease: "in(1.6)" }],
        opacity: [{ from: 0, to: 1, duration: dur * 0.16 }, { to: 1, duration: dur * 0.48 }, { to: 0, duration: dur * 0.36 }],
        onComplete: () => el.remove(),
      });
    }

    // Jaring pengaman: layer dihapus walau onComplete per-partikel terlewat.
    window.setTimeout(() => {
      layer.remove();
      done();
    }, MAX_MS + 200);
  } catch {
    // Chunk gagal dimuat (offline dkk.) — celebrasi hanya bumbu, bukan fitur.
    done();
  }
}
