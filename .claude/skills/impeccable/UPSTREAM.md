# Upstream Provenance — impeccable

- Upstream: https://github.com/pbakaus/impeccable
- Installed version: 4.12.0 (npm package `impeccable`@4.12.0)
- Upstream commit at install time: `89dd7ea1627fa5a68fc528212293fa9e46ee8972` (2026-11-28)
- Install method: official CLI
  `npx impeccable install --scope=project --providers=claude --yes`
  (project-local layout `.claude/skills/impeccable` + hooks in
  `.claude/settings.local.json`), then `LICENSE` copied verbatim from the
  upstream commit.
- License: Apache 2.0 (see `LICENSE`) — © Paul Bakaus
- Home: https://impeccable.style

## Contents

- `SKILL.md` — skill entrypoint: 24 commands (critique, audit, polish, layout,
  distill, typeset, colorize, harden, onboard, optimize, adapt, animate, …)
- `reference/` — per-command playbooks + `craft-floor.md` (binding quality floor)
- `agents/` — sub-agent definitions (asset-producer, documenter, …)
- `scripts/impeccable` — launcher for the detector engine (binary, checksum-verified)
- Hooks: `.claude/settings.local.json` (SessionStart, PostToolUse Edit|Write,
  Stop) — run the deterministic detector on UI file edits from the project
  directory; read-only scan, no agent-permission expansion.

## Updating

Re-run `npx impeccable update` (or reinstall at the new version), re-copy
`LICENSE`, and update the commit hash above.
