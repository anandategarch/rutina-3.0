---
name: Rutina 3.0
description: Field Notes — Calm Editorial Utility. Warm paper, ink text, one forest-green action color; module hues as metadata only.
mode: operate
colors:
  paper: "#f4f3ee"
  ink: "#232a26"
  card: "#fcfbf7"
  primary: "#315b48"
  on-primary: "#ffffff"
  secondary: "#e8ebe5"
  secondary-foreground: "#465149"
  muted: "#e8ebe5"
  muted-foreground: "#606a63"
  accent: "#e6ede7"
  accent-foreground: "#2f5542"
  destructive: "#a3483c"
  border: "#d9ded7"
  input-border: "#d1d8d0"
  focus-ring: "#315b48"
  chart-1-garden: "#315b48"
  chart-2-studio: "#4c6e86"
  chart-3-vault: "#3d766b"
  chart-4-gold: "#8a6b35"
  chart-5-writer: "#a15f49"
  chart-out-clay: "#a3483c"
  chart-neutral: "#8a9389"
  garden: "#315b48"
  garden-deep: "#294c3c"
  garden-soft: "#e7eee8"
  studio: "#4c6e86"
  studio-deep: "#3a566b"
  studio-soft: "#e8edf1"
  vault: "#3d766b"
  vault-deep: "#2f5c54"
  vault-soft: "#e5eeeb"
  writer: "#a15f49"
  writer-deep: "#794534"
  writer-soft: "#f1e8e3"
  gold: "#8a6b35"
  gold-deep: "#695127"
  gold-soft: "#f1ecdf"
  clay: "#a3483c"
  clay-deep: "#7b342d"
  clay-soft: "#f3e7e4"
  cream: "#f4f3ee"
  dark-paper: "#171d19"
  dark-ink: "#e7ece6"
  dark-card: "#222a24"
  dark-primary: "#91b59b"
  dark-on-primary: "#17231b"
typography:
  scale:
    "11": "11px"
    "12": "0.75rem"
    "14": "0.875rem"
    "16": "1rem"
    "18": "1.125rem"
    "20": "1.25rem"
    "22": "1.375rem"
    "24": "1.5rem"
    "26": "1.625rem"
    "30": "1.875rem"
  fluid:
    hero-sm: "clamp(1.125rem, 3.5vw + 0.25rem, 1.375rem)"
    hero-lg: "clamp(1.375rem, 4vw + 0.5rem, 1.625rem)"
  ramp-note: >-
    11px is the deliberate micro-label step (uppercase, tracked, semibold, 28
    uses) — the floor for functional text; 10px is not part of the ramp.
    Tailwind classes: text-xs(12) sm(14) base(16) lg(18) xl(20) 2xl(24) 3xl(30).
  display:
    fontFamily: "var(--font-display), ui-rounded, system-ui, sans-serif"
    fontWeight: 800
    lineHeight: 1.2
    note: "Nunito variable — ALL headings (rounded terminals)"
  body:
    fontFamily: "var(--font-body), ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.5
    note: "DM Sans variable — body text"
  handwritten:
    fontFamily: "var(--font-hand), cursive"
    note: "Caveat — quotes and personal accents ONLY"
  number:
    note: "tabular-nums on every data figure; font-feature-settings already global"
rounded:
  sm: "8px"
  md: "12px"
  card: "14px"
  tile: "18px"
  sheet: "18px"
  pill: "999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "24px"
  bento-gap: "10px"
  page-x: "16px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    rounded: "{rounded.pill}"
    height: "44px"
  button-primary-hover:
    backgroundColor: "{colors.garden-deep}"
  button-destructive:
    backgroundColor: "{colors.destructive}"
    textColor: "{colors.on-primary}"
    rounded: "{rounded.pill}"
    height: "44px"
  card:
    backgroundColor: "{colors.card}"
    textColor: "{colors.ink}"
    rounded: "{rounded.card}"
    note: "shadow-soft; border border-border/60-70"
  bento-tile:
    backgroundColor: "{colors.card}"
    rounded: "{rounded.tile}"
    note: "shadow-soft; hover scale 1.02 (pointer only, reduced-motion guarded)"
  chip-module:
    backgroundColor: "{colors.garden-soft}"
    textColor: "{colors.garden-deep}"
    rounded: "{rounded.pill}"
    note: "same shape with the module's own soft/deep pair"
  sheet:
    backgroundColor: "{colors.card}"
    rounded: "{rounded.sheet}"
    note: "vaul drawer; sticky footer submit outside scroll area"
  bottom-nav:
    backgroundColor: "{colors.card}"
    note: "95% card + backdrop-blur; active pill garden-soft/garden-deep"
shadows:
  soft: "0 1px 2px rgba(35,42,38,0.06), 0 4px 12px rgba(35,42,38,0.08)"
  lift: "0 4px 8px rgba(35,42,38,0.08), 0 12px 28px rgba(35,42,38,0.14)"
  clay: "0 2px 4px rgba(35,42,38,0.10)"
  note: "all have offset + blur; zero-offset halos are banned"
motion:
  fast: "150ms"
  base: "250ms"
  slow: "350ms"
  exit: "150ms"
  ease-out: "cubic-bezier(0.22, 1, 0.36, 1)"
  ease-ui: "cubic-bezier(0.2, 0.8, 0.2, 1)"
  ease-in: "cubic-bezier(0.4, 0, 1, 1)"
  note: "enter decelerates; exit 60-70% of enter; no curve overshoots its mark; prefers-reduced-motion always guarded"
---

# Design System: Rutina 3.0

## Overview

**Creative North Star: "Field Notes — Calm Editorial Utility".**

The ground is warm paper (`#f4f3ee`) with a subtle grid texture (`paper-grid`); text is ink; forest green (`#315b48`) is the single primary action color. Module hues (garden, studio, vault, writer, gold, clay) are metadata — they mark meaning on icons, chips, indicators, active states, and chart series, never on statistic card backgrounds. Rutina is an **Operate** surface: scanability, consistency, native mobile expectations, and data legibility outrank expression; identity lives in precise details.

**Key characteristics:**
- 85–90% of the UI sits on paper or warm neutral card; color appears sparingly and always means something.
- Radius is editorial: 14px cards (`rounded-lg`), 18px tiles/sheets (`rounded-xl`), pill buttons, circular FAB.
- Every data figure is tabular; every figure inherits semantic color from module tone discipline.
- Dark mode is a full first-class theme: green-black canvas `#171d19`, sage-light primary `#91b59b`.

## Colors

Single source of truth: `src/app/globals.css` (`:root` and `.dark`). Root-level `DESIGN.md` mirrors the tokens for machine readers; when values diverge, `globals.css` wins.

**Named rules:**

- **The One Primary Rule.** Garden `#315b48` is the only primary/action color (7.7:1 with white text). Buttons, active nav, progress, links.
- **The Module-Tone Discipline.** studio = fitness, vault = finance, writer = journal ONLY, gold = achievement/milestone/streak ONLY, clay = danger/negative, garden = habits/consistency. Each family has solid (white-text safe), deep (text on soft), soft (tint) tiers. Module color is used sparingly — icons, small indicators, labels, active states, chart series.
- **The No Raw Tailwind Rule.** Raw Tailwind color classes (`bg-emerald-500`) and arbitrary hex (`bg-[#...]`) are banned in components. Everything routes through semantic tokens.
- **Dark tone inversion.** In dark mode, `solid` tiers stay dark (white text safe) while `deep` tiers invert to light (readable on dark soft surfaces). Series meaning never changes between themes.

Contrast was measured: 34/34 critical pairs ≥ 4.5:1 (WCAG 2.1 AA) across light and dark — the table with measured ratios lives in `docs/DESIGN.md` §1a. Chart ramps: `--chart-1..5` follow module meaning; `--chart-out` (clay) marks negatives; `--chart-neutral` is editorial gray.

## Typography

Three faces, loaded via `next/font` (self-hosted, no FOUT):

| Role | Face | Usage |
|---|---|---|
| Display / headings | **Nunito** (variable 200–1000) | ALL headings, bold UI labels; rounded terminals carry the identity |
| Body | **DM Sans** (variable) | Body copy, lists, secondary text |
| Handwritten | **Caveat** (variable) | Quotes and personal accents ONLY (journal prompts, quote card) |

Rules: numbers use `tabular-nums`; helper text never below `text-xs` (12px); multi-sentence guidance uses `text-sm`; headings set with `.font-display` (Nunito 800). Do not introduce new font families.

## Layout

Mobile-first: designed at 360px, verified at 390/768/1024/1440/1920. The app shell is full-bleed (`h-dvh`); content lives in a centered `max-w-[512px]` column on wider screens — the desktop experience is the same app, not a different layout. Internal scroll containers use `overscroll-contain` + `scroll-thin`; iOS safe areas are respected on every edge (`pt-safe`/`pb-safe`/`env(safe-area-inset-*)`). The bento boards on Beranda use a 10px gap (`gap-2.5`) with varied spans; section spacing between boards is 12–16px. Bottom nav is a 5-slot grid (2 tabs + FAB + 2 tabs) with a 4-ring paper cutout around the FAB.

## Elevation & Depth

Three shadow tokens, all with real offset + blur (zero-offset chromatic halos are banned):

- `shadow-soft` — resting cards and tiles.
- `shadow-lift` — FAB and genuinely floating controls.
- `shadow-clay` — small pressed/tactile elements (quick-action tiles).

`.dark` variants re-balance alpha rather than switch models. Hover elevation is expressed via `.bento-tile` scale 1.02 (pointer-fine only, `prefers-reduced-motion` guarded) — not by stacking bigger shadows.

## Shapes

Cards `rounded-lg` (14px); bento tiles and sheets `rounded-xl` (18px); chips and buttons pill-shaped; FAB circular. Nested radius follows the concentric utility system: `.r-inner` / `.r-inner-b` derive inner radius from `--r-outer`/`--r-gap` so tiles inside tiles never have mismatched corners. Focus indicator: 2px `--ring` (garden/sage) outline — always visible on keyboard navigation.

## Components

Bindings for the primitives that exist in code (`src/components/rutina/primitives.tsx`, `src/components/ui/*`):

- **Buttons**: pill, min-height 44px; primary garden/white; destructive clay/white; `.press` touch feedback on all tappable controls; dialog/sheet action buttons keep ≥44px height.
- **Cards**: `bg-card` + `border-border/60` + `shadow-soft` + `rounded-lg`; no card-in-card stacking without the concentric radius utilities.
- **Chips/tones**: module soft/deep pairs (`bg-{tone}-soft text-{tone}-deep`); never colored text on unrelated hues.
- **Sheets (vaul)**: sticky footer with submit button outside the scroll area; real `<form onSubmit>`; drag handle; `max-h-[85svh]`.
- **Bottom navigation**: persistent, `bg-card/95` + blur, active tab gets garden-soft pill (layoutId motion, tween 150ms, no overshoot).
- **States**: every data region has loading (skeleton pulse), empty (`EmptyState`), and error (message + "Coba Lagi") variants; destructive actions confirm via `ConfirmDiscard`/alert-dialog.

## Do's and Don'ts

### Do:
- **Do** route every color through semantic tokens; module colors carry meaning (see the discipline table in `docs/DESIGN.md` §1a).
- **Do** keep all data figures tabular and in Nunito for hero numbers.
- **Do** guard every animation with `prefers-reduced-motion` and cap entrance motion at 1–2 key elements per view (`.rise-in`).
- **Do** preserve the calendar-chip exception (34×53px with expanded hit-area, marked `data-audit-tap-exception`) documented in `docs/DESIGN.md` §2.

### Don't:
- **Don't** use raw Tailwind palette classes or arbitrary hex in components.
- **Don't** fill statistic cards with module colors; module tone is metadata, not surface.
- **Don't** add gradient text, glassmorphism, zero-offset glows, side-stripe borders, eyebrow/kicker labels, hero-metric templates, emoji icons, or decorative infinite animation — all are banned (craft floor + docs/DESIGN.md §4a).
- **Don't** invent new tokens in DESIGN.md that don't exist in `globals.css` — extend `globals.css` first, then mirror.

## Where it lives

- `src/app/globals.css` — token source of truth (`:root` light, `.dark` dark, `@theme inline` mapping, utilities).
- `docs/DESIGN.md` — implementation rules, UX law, module-tone table with measured contrast, audit backlog, attribution. This root file and `docs/DESIGN.md` are one system: **root DESIGN.md = visual system + machine tokens; docs/DESIGN.md = implementation law + product decisions**.
- `PRODUCT.md` — product truth that constrains design decisions.
