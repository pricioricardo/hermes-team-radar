# Changelog

All notable changes to this project are documented in this file. Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [0.4.0] - 2026-12-16 — local unreleased candidate

Status: local candidate on `feature/radar-040`. Not published as a GitHub release, not added to the Hermes plugin catalog, and not merged. The `v0.3.0` tag and the catalog still point to older versions; no release asset exists for 0.4.0.

### Added

- **Health/status model** — ordered Desktop health states (`Offline`, `Loading`, `Critical`, `Degraded`, `Attention`, `Healthy`, `Idle`) derived from the snapshot and connection errors, with a status chip, popover, and retry on outage.
- **Always-available demo isolation** — the synthetic demo is local to the full page, works even while live workers are active, and never calls the gateway, writes to a board, consumes API tokens, emits notifications, or replaces live monitoring in the dock/title bar/status bar.
- **Timeline** — Activity timeline of metadata-only events (period, agent filter, newest entries plus an "Older activity" disclosure).
- **Usage, estimate, model/agent comparison, UTC chart, CSV** — usage summary with token/cost estimates, daily token bars grouped by UTC session-start date, by-model and by-agent breakdowns, per-device thresholds, and a sanitized, BOM-prefixed CSV export.
- **Configurable alerts** — transition-based `stalled`, `fallback`, `blocked`, `done`, `allDone`, `subagent`, `highBurn`, and `possibleLoop` alerts with per-device thresholds, alert-type toggles, and muted profiles; OS notification and optional pet callout delivery are feature-detected.
- **Loop heuristics** — `repeat`, `error`, `burn`, and `restarts` signals computed in memory from bounded recent data, without exposing tool arguments or tool output and without taking any action on workers.
- **Failures/offline handling** — board mismatch treated as an error with no cross-board fallback, `partial: true` and a visible partial-history notice for missing/truncated data, and a HTTP 422 for out-of-range history requests.
- **Full i18n audit** — EN default and PT (pt-BR) option across CLI, slash command, Dashboard, Desktop, and history/alerts/health strings; collector JSON keys and status identifiers stay stable English values.
- **Entry endpoint** — new `GET /history?board=<slug>&days=<1..30>` route in the Dashboard/gateway plugin feeding the Desktop Activity and Usage tabs.

### Changed

- Builds on the **v0.3.1 catalog state** (latest committed work): the manifest stays `manifest_version: 2`, `requires_hermes: ">=0.23.0"`, `provides_commands: [radar]`, `provides_tools: []`, with no core overrides.
- Installation guidance targets the local clone rather than a catalog or pipe-to-shell installer; gateway plugin and Desktop UI must be updated as a matching pair.
- The dock now starts in `Hidden` on devices with no stored preference in this candidate.

### Fixed

- Addressed review findings across collector, CLI/slash output, Dashboard API, and Desktop UI (locale resolution, safe Windows PID probe, renderable title-bar area, slug validation, SDK `fetchJSON` usage, and read-only access).
- Fixed late-poll supersede so an older in-flight poll response cannot overwrite a newer snapshot, avoiding stale health/readings after refresh or board changes.

### Upgrades

- Install from a local clone and run `./install.sh`; do not expect a 0.4.0 release asset or catalog entry.
- Update the gateway plugin and the Desktop UI together — a `0.4.0` Desktop requires the matching `0.4.0` `/history` endpoint, otherwise history fails to load while live overview may still work.
- Restart `hermes dashboard` and reload desktop plugins after installing; verify with `hermes radar --boards` and `hermes radar --board default`.

### Limitations

- Heuristic fallback/stall/burn/loop signals can false-positive or false-negative and never trigger automatic intervention; session-to-task linking can leave model/token data unknown.
- History is bounded (500 events, 200 runs, 32 profiles, 400 candidate sessions per profile, 1-second budget, 64 KiB log tail) and totals are by UTC session-start date, not split across days.
- Cost figures are estimates from stored fields and may be missing; only English and Portuguese are supported; the Windows PID path was not exercised on a physical Windows host in this workspace.

### Verification

- Python collector and history tests: `python3 -m unittest discover -s tests -p 'test_*.py' -v` — 26 tests passed locally.
- JavaScript tests: `node --test tests/*.mjs` — 42 tests passed locally (health priority, demo isolation, polling guards, dock/status behavior, alerts, history UI).
- Desktop syntax: `node --input-type=module --check < desktop/plugin.js` — passed locally.
- `hermes plugins validate .` is available when the Hermes CLI is installed; no CI result is claimed here.
