<div align="center">

# 📡 Hermes Team Radar

**Live, read-only observability radar for Hermes Agent multi-agent teams & Kanban boards.**

Spot silent model fallbacks, stalled workers, high token burn, active subagents, and blocked tasks in real time — without touching a single line of Hermes core.

[![Release](https://img.shields.io/github/v/release/pricioricardo/hermes-team-radar?color=10b981&style=flat-square)](https://github.com/pricioricardo/hermes-team-radar/releases)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg?style=flat-square)](LICENSE)
[![Hermes Plugin](https://img.shields.io/badge/Hermes%20Plugin-v2%20Manifest-6366f1?style=flat-square)](plugin.yaml)
[![SQLite Read-Only](https://img.shields.io/badge/SQLite-read--only%20(%3Fmode%3Dro)-14b8a6?style=flat-square)](#architecture--privacy)
[![i18n](https://img.shields.io/badge/i18n-EN%20%7C%20PT--BR-f59e0b?style=flat-square)](#features)

<br/>

![Hermes Team Radar docked right pane inside Hermes Desktop](docs/images/desktop-radar-hero.png)

</div>

---

## Why Hermes Team Radar?

When you orchestrate a multi-agent team on Hermes Kanban boards, critical runtime signals are easy to miss across terminal tabs and profile logs:

- **Did a worker silently fall back** from your primary model to a cheaper or different provider?
- **Is a worker actually making progress**, or has its heartbeat gone stale / process died?
- **Which subagents were spawned**, what model are they running, and how many tokens/dollars is a session burning right now?
- **Why is a task blocked**, and what is its exact `#task_id` to unblock or inspect?

**Hermes Team Radar** answers all of those in one glance — right beside your chat in Hermes Desktop, in a full-page `/team-radar` view, via `/radar` in chat, or from the CLI.

---

## Features

| Capability | What it gives you |
| :--- | :--- |
| **Auto-Docking Right Pane** | Opens automatically in `Auto` mode while workers are `running` or `blocked`, and tucks away cleanly when the team is idle. |
| **1-Click Independent Toggle** | Show/hide only the Team Radar pane from the top-right titlebar (`◫ Radar`), panel header (`×`), bottom statusbar, or `⌘K` command palette. |
| **Real vs. Configured Model** | Compares each profile's configured model/provider against live session telemetry and flags silent **FALLBACK** drift (`expected → actual`), per-task overrides, and auxiliary models. |
| **Full Token & Cost Telemetry** | Live session `tot`, active context window (`ctx`), `in`/`out`, prompt `cache`, reasoning (`think`), API calls, tool calls, and estimated cost. |
| **Subagent X-Ray** | Lists active and completed child subagents with `provider/model`, status, and tool counts so you can verify `fast` / `standard` / `deep` delegation live. |
| **Stall & High-Burn Alerts** | Flags stale heartbeats (`>= 3m`) or dead worker PIDs (`STALLED`) and high token consumption (`HIGH BURN`), with deduplicated OS notifications (`ctx.os.notify`) and optional pet callouts (`ctx.pet.say`). |
| **Expandable Block Details** | Click any blocked card to read the exact block reason inline and copy its `#task_id` in one click. |
| **Bilingual UI (`EN` / `PT-BR`)** | Automatically follows your Hermes Desktop locale via `ctx.i18n.register`. |
| **Zero Core Overrides** | Pure standalone plugin (`manifest_version: 2`). Opens `kanban.db` and profile `state.db` exclusively in SQLite read-only URI mode (`?mode=ro`). |

---

## Views & Interfaces

### 1. Full-Page Team Overview (`/team-radar`)
Click `↗` in the docked pane, select **Team Radar** in the sidebar, or run `⌘K → Team Radar` to open the full board overview with live KPIs and per-profile cards:

![Full-page Team Radar dashboard](docs/images/full-page-radar.png)

### 2. Slash Command & CLI (`/radar` & `hermes radar`)
Works anywhere — in chat, over SSH, or in automation scripts (including `--json` output):

![CLI and slash command output for hermes radar](docs/images/cli-slash-radar.png)

```bash
# Chat slash commands
/radar                  # Active board summary
/radar acme-app         # Specific board
/radar acme-app json    # Machine-readable JSON snapshot
/radar boards           # List available Kanban boards

# CLI equivalents
hermes radar --board acme-app
hermes radar --board acme-app --json
hermes radar --boards
```

---

## Alert & Status Badges

| Badge | Trigger | Actionable Signal |
| :--- | :--- | :--- |
| `PRIMARY` | Live session matches configured provider & model | Worker is running on its intended model. |
| `FALLBACK` | Live session differs from configured model/provider | Silent fallback occurred (e.g. quota/rate-limit) — shows `expected → actual`. |
| `STALLED` | Worker heartbeat `>= 180s` old or worker PID no longer alive | Worker may be hung or crashed; inspect logs or requeue. |
| `HIGH BURN` | Live session token usage crosses high-consumption threshold | Catch runaway loops early before burning quota. |
| `BLOCKED` | Task is in `blocked` state | Click card to expand the exact `block_reason` and copy `#task_id`. |

---

## Installation

### Standard install (local Hermes or VPS gateway)
```bash
hermes plugins install https://github.com/pricioricardo/hermes-team-radar
hermes plugins enable hermes-team-radar
```

### From a local clone
```bash
git clone https://github.com/pricioricardo/hermes-team-radar.git
cd hermes-team-radar
./install.sh
hermes plugins enable hermes-team-radar
```

### Hermes Desktop connected to a remote gateway
Desktop UI plugins load from the machine running the **Hermes Desktop** app (not the remote VPS).
1. Install & enable the plugin on your gateway host (above) so the read-only API endpoint and `/radar` command are active.
2. Download [`plugin.js`](https://github.com/pricioricardo/hermes-team-radar/releases/latest/download/plugin.js) (or copy `desktop/plugin.js`) into your local desktop plugins directory:
   - **Windows:** `%USERPROFILE%\.hermes\desktop-plugins\hermes-team-radar\plugin.js`
   - **macOS / Linux:** `~/.hermes/desktop-plugins/hermes-team-radar/plugin.js`
3. In Hermes Desktop, open `⌘K` and run **Reload desktop plugins**.

---

## Dock Modes & Controls

| Mode | Behavior |
| :--- | :--- |
| **Auto** *(default)* | Docked pane opens automatically while any worker is `running` or `blocked`, and collapses when idle. |
| **Pinned** | Docked pane stays visible continuously. |
| **Hidden** | Docked pane stays closed (statusbar chip and `◫ Radar` titlebar button remain live). |

- **Titlebar button (`◫ Radar`):** 1-click toggle to show/hide only the Team Radar pane.
- **Panel header (`×` / `↗`):** close the pane or expand to `/team-radar`.
- **Command Palette (`⌘K`):** `Team Radar: Toggle side pane`, `Team Radar: Open full page`, `Team Radar: Cycle dock mode`.

---

## Architecture & Privacy

```mermaid
flowchart LR
    K[(kanban.db<br/>?mode=ro)] --> C[collector.py<br/>Read-Only Aggregator]
    S[(profiles/*/state.db<br/>?mode=ro)] --> C
    P[(profiles/*/config.yaml<br/>read-only)] --> C
    C --> API[Dashboard Plugin API<br/>/api/plugins/hermes-team-radar/live]
    C --> CMD[/radar & hermes radar CLI]
    API --> UI[Hermes Desktop Plugin<br/>Docked Pane + /team-radar + Statusbar]
```

- **100% read-only:** opens local `kanban.db` and sibling profile `state.db` files exclusively in SQLite read-only URI mode (`?mode=ro`) and reads profile `config.yaml` model/provider settings. Never writes to Hermes files.
- **Local PID liveness check:** checks whether a running Kanban worker PID is still alive using `os.kill(pid, 0)` on POSIX (signal 0 — no signal sent) and `OpenProcess`/`GetExitCodeProcess` on Windows.
- **Zero network, zero shell, zero credentials:** no external network calls, no shell commands, no telemetry, no self-updating code, and no credential or `.env` reads.
- **Safe by design:** passes `hermes plugins validate --install-deps` with no core overrides and stays strictly inside the Desktop plugin SDK surface.

---

## Development & Validation

```bash
# Run unit tests
python3 -m unittest discover -s tests -p 'test_*.py' -v

# Syntax-check the Desktop plugin
node --check desktop/plugin.js

# Validate Hermes plugin manifest & structure
hermes plugins validate .
```

---

## License

[MIT](LICENSE) — built by [@pricioricardo](https://github.com/pricioricardo) for the Hermes Agent community.
