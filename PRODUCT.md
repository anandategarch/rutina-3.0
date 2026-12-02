# Product

<!-- impeccable:product-schema 1 -->

## Platform

Web — mobile-first SPA (single route, hash-based navigation), installable as a PWA. Built with Next.js 16 (App Router), React 19, Tailwind CSS 4, shadcn/ui subset, Prisma + SQLite/Turso (libSQL). All "today" logic runs in Asia/Jakarta time (`jakartaToday()`).

## Users

A single person managing their own daily routine: the app is personal, single-user, and has no authentication or multi-tenant features. The UI language is Indonesian. Evidence: API routes read/write one shared dataset with no user scoping, and `README.md` presents Rutina as "aplikasi personal mobile-first". Do not invent user counts, demographics, testimonials, or growth claims — none exist in the repository.

## Product Purpose

Rutina 3.0 helps the user run one consistent daily system: keep habits alive, train and log the body, keep money accounted, and reflect in a journal — then see the honest aggregate in statistics. Success is measured in completed daily loops: today's missions done, the day closed (misi · kas · refleksi), streaks protected, money recorded before it scatters.

## Positioning

A calm editorial utility — "Field Notes / Calm Editorial Utility" (see `DESIGN.md` and `docs/DESIGN.md`). Rutina is an **Operate** product: the visitor completes tasks; scanability, consistency, native interaction expectations, and data legibility outrank expression. Identity lives in precise details (paper texture, tabular numerals, one forest-green action color), not in decoration.

## Operating Context

- Seven screens via one route: Beranda (home), Kebiasaan/The Garden (habits), Bugar/Performance Studio (fitness), Keuangan/The Vault (finance), Jurnal/Writing Room (journal), Statistik (stats), Profil (profile). Four bottom-nav tabs + a quick-action hub (drawer) + six quick-action sheets (habit, journal, transaction, workout, food, check-in).
- Data flows through Next.js route handlers (`src/app/api/**`) — **route handlers, not Server Actions** — to Prisma over SQLite (dev) or Turso/libSQL (production). Client state: Zustand store synced to `location.hash`; server state: TanStack Query with offline persistence.
- Recurring product loops: daily agenda + close-the-day ritual on Beranda; "Hari Bolong" (forgotten-finance detection with quantified impact, back-dated entry, cash reconciliation); "Rumah Kaca" (greenhouse: once-weekly streak protection for forgotten habit days); daily check-in (mood/energy/sleep).
- Backups: full JSON export/import and CSV export from Profil.

## Capabilities and Constraints

- Modules: habit tracking (scheduled, measurable, archivable), fitness (cardio, strength, food intake, body metrics, daily check-ins), personal finance (multi-wallet, income/expense/transfer transactions, category budgets, savings goals), journaling (folders, mood, pinned notes), statistics (habit radar, 90-day heatmap, weight trend, category composition, achievements & XP). Trophies unlock automatically from real data via a server-side evaluator (`achievements-eval.ts`).
- Keyboard-first layer for desktop: command palette (Ctrl/Cmd+K), `g`-jump shortcuts, `n` quick-action hub, `?` help — guarded so typing and open overlays are never hijacked. Deletes of transactions and journal entries are undoable via a 7-second toast action; habit deletion relies on archive + confirmation. While offline, a banner states that the last saved snapshot is shown.
- Destructive actions (delete habit/wallet/journal, reset data, import-overwrite) always require confirmation; import merges are validated server-side.
- Theme: light + dark, switchable in Profil, both WCAG AA tested.
- Constraints: bundle stays lean (no new heavy UI libraries); no new routes outside `/` (SPA by design); timezone math must never use raw UTC dates; schema self-heal exists but must stay fast-pathed (see `docs/PERF-FIRST-LOAD.md`).

## Brand Commitments

Calm, warm, precise. Field Notes voice: short, concrete Indonesian copy; headings carry nouns; no marketing tone, no exclamation inflation, no emoji as icons (Lucide only). Numbers are tabular; risk/impact figures stay quiet (clay tone), milestones quiet-positive (gold tone). The app should feel like a well-kept paper notebook: warm paper ground, ink text, one forest-green action color, soft elevation.

Three-word personality: **tenang, teliti, tertata** (calm, precise, orderly).

## Evidence on Hand

- `README.md`: feature list, stack, quick start, script catalog.
- `docs/DESIGN.md`: binding design system (palette table with measured WCAG ratios, module tone discipline, interaction rules, audit backlog).
- `src/app/globals.css`: the token source of truth (light + dark values, motion tokens, press/rise-in/bento-tile utilities).
- `docs/PERF-FIRST-LOAD.md`: startup performance budgets and methodology.
- `tests/startup.spec.ts` + `tests/startup-perf.spec.ts`: 16 integration scenarios + performance scenarios; `scripts/design-audit.mjs`: 6-viewport heuristic audit.
- The repository contains no user research, testimonials, or usage analytics; none may be fabricated.

## Product Principles

1. **Honest data over flattering data.** Streaks, missed days, and financial gaps are shown as they are, with treatment paths (Catat Mundur, Rekonsiliasi Kas, Rumah Kaca) — never punished, never hidden.
2. **One primary action color.** Garden green is the only primary; module colors are metadata (icons, chips, chart series), never card backgrounds.
3. **Fast, then calm.** First usable home ≤ 5s cold / ≤ 3s warm (p50). Loading states are skeletons, not spinners; failures are recoverable, not fatal.
4. **Mobile is the product.** 44×44px touch targets, safe-area insets, sheet-based input, back-button closes overlays. Desktop gets a centered 512px column, not a different app.
5. **Preserve the Field Notes identity.** Refinements keep the incumbent world (warm paper #f4f3ee, forest green #315b48, Nunito/DM Sans/Caveat, Garden/Studio/Vault/Writer/Gold/Clay). A full redesign requires explicit approval — see CLAUDE.md.
