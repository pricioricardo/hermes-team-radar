🌐 [English](MANUAL.md) · [Português (BR)](MANUAL.pt-BR.md) · [← Back to the README](../README.md)

# Hermes Team Radar manual

Reference for version **0.5.0**. For a quick tour, start with the [README](../README.md).

## Contents

- [What Hermes Team Radar does](#what-hermes-team-radar-does)
- [Features](#features)
- [Installation](#installation)
- [Views and interfaces](#views-and-interfaces)
- [Demo mode](#demo-mode)
- [Health statuses](#health-statuses)
- [Thresholds, signals, and alerts](#thresholds-signals-and-alerts)
- [Activity and usage history](#activity-and-usage-history)
- [Languages and localization](#languages-and-localization)
- [Architecture and data flow](#architecture-and-data-flow)
- [Board resolution and host integration details](#board-resolution-and-host-integration-details)
- [Privacy, security, and read-only access](#privacy-security-and-read-only-access)
- [Limitations and compatibility](#limitations-and-compatibility)
- [Development and validation](#development-and-validation)

## What Hermes Team Radar does

When agents work through a Hermes Kanban board, useful runtime signals are spread across profile configs, session databases, worker logs, and task rows. Hermes Team Radar collects those signals into a single read-only view:

- Is each profile running the model it is configured to use, or did it silently **fall back** to another model or provider?
- Is a worker still making progress, or is its process dead or heartbeat stale?
- How many tokens and estimated dollars is each running session consuming, and how full is its context?
- Which subagents are active or finished, which model are they using, and how many tools have they called?
- Which tasks are blocked, why, and what is the exact task ID to inspect?
- How has the team's activity and token usage changed over the last 1, 7, 14, or 30 days?

The same collector feeds the **Desktop plugin** (docked side pane, full page, status bar card, title bar toggle), the **Dashboard tab**, **`/radar`** in chat, and **`hermes radar`** in a terminal. Everything runs locally and reads the data without modifying it.

## Features

| Capability | What it provides |
| :--- | :--- |
| **Read-only collector** | Reads `kanban.db`, profile `state.db`, profile `config.yaml`, and a bounded tail of worker logs. Never writes to Hermes databases or config files. |
| **Real vs. configured model** | Compares the configured profile model (or task override) with the live session's actual model. Distinguishes `primary`, `override`, `fallback`, and `unknown`; shows provider changes separately. |
| **Running worker cards** | Profile, task ID and title, elapsed time, heartbeat age, PID liveness, current activity, git branch when present, model/provider, task tools, and token/cost telemetry. |
| **Token and context telemetry** | Session total (`tot`), current context (`ctx`), input/output, cache read/write, reasoning (`think`), API calls, tool calls, messages, and estimated cost. |
| **Subagent X-ray** | Child sessions linked by `parent_session_id`, with provider/model, active/done state, tool count, and last activity tooltip. |
| **Stall, burn, and possible-loop signals** | Flags stale heartbeats or dead PIDs (`stalled`), high token/context use (`high_burn`), and heuristic possible loops (`repeat`, `error`, `burn`, `restarts`). |
| **Blocked task details** | Blocked cards show the block kind and title; expand to read the recorded reason (falling back to the task's last failure error) and copy the task ID. |
| **Four Desktop views** | **Overview**, **Activity**, **Usage**, and **Alerts** in the full page; docked pane and status bar popover summarize the live state. |
| **Status bar card** | A compact health label and popover listing running agents, blocked tasks, live token/cost totals, and shortcuts to the pane and full page. |
| **Title bar toggle** | A `◫ Radar` button in the Desktop title bar shows or hides only the Radar pane. |
| **Alerts and preferences** | Transition-based OS notifications and optional pet callouts. Adjust stall, total-token, and context-token thresholds, mute profiles, or disable individual alert types. Stored per device. |
| **Activity and usage history** | Rolling 1, 7, 14, or 30-day views, agent filter, UTC daily usage bars, model/agent breakdowns, partial-history marker, and CSV export. |
| **All active boards** | Pinned pane option that groups running workers from every board, with a notice when a board could not be read. |
| **Adaptive refresh** | Checks every 5 seconds while workers run and less often on a quiet board or in a hidden window. |
| **Local demo** | A synthetic demo snapshot rendered only on the page, with no board writes, API usage, or notifications. |
| **Bilingual UI** | English by default, Portuguese (pt-BR) selectable in the Desktop and Dashboard UIs and in CLI/slash output. |
| **CLI, slash command, Dashboard tab, Desktop plugin** | `hermes radar`, `/radar`, `/team-radar` Dashboard tab, and Desktop plugin all use the same collector. |
| **Standalone plugin** | `manifest_version: 2`, no core overrides, declares `requires_hermes: ">=0.23.0"` and the `radar` command. |

## Installation

### Requirements

- Hermes Agent **>= 0.23.0** (declared in `plugin.yaml`).
- Python 3 and SQLite access to the Hermes home directory for the collector and plugin API.
- Node.js only for running the JavaScript tests and syntax checks.
- For Desktop UI features, Hermes Desktop or Hermes Webapp with the plugin SDK. The gateway and Desktop plugin should be the same version.

### Install from the Hermes catalog

```bash
hermes plugins install hermes-team-radar --enable
```

You can also open the [Marketplace page](https://hermesagent.com/marketplace/hermes-team-radar) and choose install. The catalog installs the exact commit that was reviewed, so it can stay one release behind this repository until the next review is merged. Run `hermes plugins info hermes-team-radar` to see which version it offers.

If the pane or page does not appear in Hermes Desktop, turn on **Team Radar** under **Capabilities → Plugins**.

### Install from a local clone

Use this to get a release before the catalog picks it up. Clone the repository at the `v0.5.0` tag and use its installer. Do not use a pipe-to-shell installer.

```bash
git clone https://github.com/pricioricardo/hermes-team-radar.git
cd hermes-team-radar
git checkout v0.5.0
./install.sh
hermes plugins enable hermes-team-radar
```

`install.sh` resolves `HERMES_HOME` (default `~/.hermes`), creates the plugin directories, and symlinks the repository into:

- `$HERMES_HOME/plugins/hermes-team-radar` — plugin and collector
- `$HERMES_HOME/dashboard-plugins/hermes-team-radar` — Dashboard tab and API
- `$HERMES_HOME/desktop-plugins/hermes-team-radar` — Desktop plugin

It does not download anything and does not pipe remote content into a shell. On Windows without a Bash/symlink environment, create the same layout by copying the repository, `dashboard/`, and `desktop/` into those directories, or run the script from Git Bash/WSL if symlinks are permitted.

Then restart `hermes dashboard` if it is already running, and reload the Desktop plugin (command palette → **Reload desktop plugins**). Verify the CLI first:

```bash
hermes radar --boards
hermes radar --board default
```

The plugin's `/radar` command should also be available in chat after enabling the plugin.

### Hermes Desktop connected to a remote gateway

Desktop UI plugins load from the machine running the Desktop app, while the collector and API run on the gateway host.

1. Install and enable the plugin on the gateway host as above, then confirm `/api/plugins/hermes-team-radar/live` is served by the gateway's dashboard process.
2. On the **local Desktop machine**, copy this repository's `desktop/plugin.js` into the local desktop plugins directory:
   - macOS / Linux: `~/.hermes/desktop-plugins/hermes-team-radar/plugin.js`
   - Windows bundled app: `%LOCALAPPDATA%\hermes\desktop-plugins\hermes-team-radar\plugin.js`
   - Custom installations: use the desktop plugins directory shown in Hermes Desktop settings.
3. Reload desktop plugins from the command palette.

Do not expect the Desktop UI to load from the remote VPS. Update both sides together: **All active boards** needs the 0.5.0 gateway plugin, and Activity and Usage need 0.4.0 or later.

## Views and interfaces

### Desktop plugin

The Desktop plugin registers:

- **Full page** at `/team-radar`, with tabs **Overview**, **Activity**, **Usage**, and **Alerts** (Alerts is hidden while the demo is active).
- **Docked side pane** in the right sidebar, with a compact running list, blocked task disclosure, team rows, fallback alerts, and a discrete **Technical details** disclosure on each running card.
- **Title bar toggle** (`◫ Radar`) in the right title bar area, plus a status dot.
- **Sidebar navigation** entry and the **`Team Radar`** page route.
- **Status bar chip** that opens a card with health, counts, running agents, blocked tasks, estimated live totals, refresh, and navigation shortcuts.
- **Command palette** entries: toggle the side pane, open the full page, and cycle dock mode.

Each view uses the same shared snapshot, requested from the local gateway API through `ctx.rest`. The page adds history requests when Activity or Usage needs them.

#### Refresh pace

The Desktop plugin checks more often while something is running and backs off when there is nothing to watch.

| Situation | Window visible | Window hidden |
| :--- | :--- | :--- |
| Workers running | 5 seconds | 15 seconds |
| No running workers | 15 seconds | 30 seconds |
| Offline | 5 seconds | 30 seconds |

- Coming back to the window refreshes at once. So do **Refresh**, switching boards, and opening the full page.
- A new task can take up to 15 seconds to appear on a quiet board, or 30 seconds while the window is hidden. Alerts follow the same delay.
- With **All active boards** on, a worker on any board counts as running. While a board cannot be read, a visible window keeps the 5-second pace.
- A slow request skips the next check instead of queueing another one.
- “Hidden” means what the host reports: usually a minimized window or a background browser tab. A window covered by another one can still count as visible, and a browser may slow background tabs further.

#### Dock modes

| Mode | Behavior |
| :--- | :--- |
| **Auto** | Shows the pane while the board has an active flow or a running/blocked task count, and hides it when there is no such work. |
| **Pinned** (`always`) | Keeps the pane visible continuously. |
| **Hidden** | Keeps the pane closed; the title bar button, status bar chip, and full page remain available. |

The mode is persisted per device in plugin storage. **A device with no stored dock mode starts in `Hidden`**; select `Auto` or `Pinned` from the pane, page, or command palette to change it. The title bar button toggles only the pane. The pane header has refresh, open-full-page, and close controls.

#### All active boards

![Pinned pane with running workers grouped by board](images/en/boards.png)

In **Pinned** mode, check **All active boards** to group running workers by board in the right pane. The choice survives chat changes and reloads. New boards appear on the next refresh if they have running workers. Completed tasks and inactive boards are omitted. An incomplete result shows a warning rather than reporting no work. Uncheck the box to return to the selected board.

This view uses the same live request (`GET /live?active_boards=true`) and requires the matching server plugin. Auto and Hidden skip cross-board collection. The page, history, status bar and alerts still follow the selected board.

#### Status bar popover and details

- The status chip reflects connectivity and health. On an outage it shows **Offline** and does not display stale readings.
- The popover shows running agents, blocked task IDs, live token totals for active flows, and an estimated cost labelled `est.`. If only some flows have finite cost values, the total is marked `(partial)`.
- Idle profiles are collapsed by default in the pane and in team sections; use the **Idle** toggle to show them.
- Running cards show a compact summary. Open **Technical details** for token breakdowns, tool calls, API calls, cost, recent tool names, and up to four subagents.

### Dashboard tab

![Dashboard tab with live flow, team members, and model switch alerts](images/en/dashboard.png)

The Dashboard plugin (`dashboard/`) adds a **Team Radar** tab at `/team-radar` after Kanban, plus API routes under `/api/plugins/hermes-team-radar/`:

- `GET /boards` — discovered board slugs.
- `GET /live?board=<slug>` — live collector snapshot. Add `active_boards=true` to include running workers from every board.
- `GET /history?board=<slug>&days=<1..30>` — rolling events and usage.

The Dashboard page provides KPI chips, live flow cards, team cards, fallback alerts, a board selector, an EN/PT toggle, manual refresh, and auto-refresh: every 5 seconds while workers run and every 15 seconds otherwise. It pauses while the browser tab is hidden and refreshes when you return. It uses `SDK.fetchJSON` with an `SDK.authedFetch` fallback rather than raw `fetch`. The multi-tab Activity, Usage, and Alerts experience lives in the Desktop plugin. Dashboard history requests outside the 1–30 day range are rejected with HTTP 422.

### Slash command and CLI

The plugin registers the `radar` command for chat and CLI.

```bash
# Chat slash commands
/radar                    # Active board summary
/radar my-board           # Specific board
/radar my-board json      # Machine-readable JSON snapshot
/radar boards             # List available boards
/radar lang=pt            # Portuguese text output
/radar help               # Usage help

# CLI equivalents
hermes radar
hermes radar --board my-board
hermes radar --board my-board --json
hermes radar --boards
hermes radar --locale pt
```

- CLI flags: `--board <slug>`, `--json`, `--boards`, and `--locale` / `--lang` (`en` or `pt`). `--boards` prints a JSON array of discovered boards.
- Text output lists the board, task counts, running flows with task/model/tools/subagents, team rows, and up to six fallback alerts from the last 24 hours.
- `--json` prints the collector snapshot. The CLI exits `0` when the snapshot is valid and `1` when the board cannot be resolved or opened.
- `/radar boards` marks the current board with `*`; JSON board entries include `slug`, `db_path`, and `is_current`.

## Demo mode

The **Start demo** button renders a self-contained synthetic snapshot for fictional profiles **Nova** and **Orion**, with fake tasks, tokens, costs, an active fallback, and synthetic history.

- Demo state is local to the full page. It does **not** call the gateway, write to any board, consume API tokens, emit notifications, or alter alert state. Polling for the live board continues in the background.
- Demo cards are labelled with the board `DEMO` and a notice: **Demo · simulated data on this page only**.
- The **Alerts** tab is hidden while the demo is active. Use **Exit demo** to return to the live overview.
- **Start demo** is available even while live workers are active. The simulation never replaces live monitoring in the dock, title bar, or status bar.
- Demo mode generates its data in memory for the page; it is not stored on disk.

## Health statuses

Desktop health is computed from the snapshot and any connection error, in this order. The first matching state wins.

| Status | When it applies | Meaning |
| :--- | :--- | :--- |
| **Offline** | Request error, or the snapshot has `ok: false` | The gateway could not be reached, the selected board is unavailable, or the backend plugin is not active. Old readings are cleared and a **Retry** action is offered. |
| **Loading** | No snapshot yet and no error | Initial load. |
| **Critical** | Any flow has `pid_alive === false`, or any `loop_reason` is `restarts` | A worker process is dead or the current task has repeatedly failed to spawn. |
| **Degraded** | Any blocked task count is non-zero, or any flow is `stalled`, or any flow has a `loop_reason` | Blocked work, stale heartbeat, or a possible loop heuristic (`repeat`, `error`, or `burn`). |
| **Attention** | Any flow is `high_burn` or has `model_status === "fallback"`, or there is any live fallback alert | Elevated token/context use or a live model fallback. |
| **Healthy** | Active flows exist, or the board has running/blocked counts | Work is active and no higher-priority condition applies. |
| **Idle** | Otherwise | The board has no active work and no warning conditions. |

> Blocked tasks are already classified as **Degraded**, so a board that is running and blocked shows **Degraded**, not **Healthy**.

Model status on each running flow:

| `model_status` | Meaning |
| :--- | :--- |
| `primary` | Actual session model equals the configured profile model and there is no task override. |
| `override` | Actual session model equals the task's `model_override`. |
| `fallback` | Actual session model differs from the task override or configured model. |
| `unknown` | Actual model or expected model is missing from the available data. |

Member state on team rows is `working` (has running tasks), `blocked` (no running tasks, has blocked tasks), `ready` (has ready tasks), or `idle`. Running cards remain the per-task source of truth; the team row summarizes the profile.

The running-card badges are `PRIMARY`, `OVERRIDE`, `FALLBACK`, `STALLED`, and `HIGH BURN`. Blocked tasks are shown in their own section with `#task_id`, optional block kind, title, expandable reason, and **Copy ID**.

## Thresholds, signals, and alerts

### Default thresholds

| Signal | Default | Where it applies |
| :--- | :--- | :--- |
| Stall heartbeat timeout | `180` seconds | Collector flags `stalled` at `heartbeat_age_seconds >= 180`; Desktop re-evaluates using the device preference. A dead PID flags stalled regardless of heartbeat. |
| Total token threshold | `2,000,000` | Collector flags `high_burn` at `total_tokens >= 2,000,000`; Desktop re-evaluates using the device preference. |
| Context token threshold | `160,000` | Collector flags `high_burn` at `context_tokens >= 160,000`; Desktop re-evaluates using the device preference. |

In the Desktop **Alerts** tab, thresholds can be changed (positive integers) and saved per device. The UI applies them to board and member flow cards and uses them for transition notifications. They are **not sent to the server** and do not change CLI, Dashboard, or JSON collector output. Threshold changes are treated as a new baseline, not as a new alert event.

Token totals include input, output, cache read, and cache write. Reasoning tokens are reported separately as `think`. Current context comes from the session's `model_config._usage_anchor.prompt_tokens` when present. Cost uses `actual_cost_usd` when available, otherwise `estimated_cost_usd`; it is an estimate, not an invoice.

### Possible-loop heuristics

Possible loops are **heuristics, not proof**. They never cause the plugin to stop or retry a worker.

| `loop_reason` | Evidence |
| :--- | :--- |
| `repeat` | Within the last 15 minutes, the newest assistant tool-call records repeat the same single tool call (same name and normalized arguments) three times in a row. |
| `error` | Within the last 15 minutes, the newest tool results are three consecutive failures from the same tool. Failures are detected from error/exception/traceback text or JSON fields such as `error`, `success: false`, `ok: false`, or non-zero `exit_code`. |
| `burn` | A linked, running kanban session has run at least 60 seconds with at least 500,000 input tokens and at least 8 API calls, but at most 256 output tokens, zero recorded tool calls, and no recent tools. |
| `restarts` | At least three earlier attempts of the current task, for the same profile, ended with `spawn_failed` within the last 30 minutes. |

Loop detection uses the linked live session. A session is linked by an `owner_admitted` event marker for the current task/run, then by the last `Session:` or `session_id:` line in the worker log, then by the nearest recent `source = 'kanban'` session. Loop evidence never includes tool arguments or tool output content.

### Fallback alerts

- Live fallback alerts are created when a running flow's actual model differs from its task override or configured profile model. They include `expected_model`, `actual_model`, task ID, and the session start time, and are marked `live`.
- Historical fallback alerts scan up to 10 recent `source = 'kanban'` sessions started in the last 24 hours whose model differs from the profile's configured model.
- The live collector returns at most 15 fallback alerts; CLI text shows up to 6 and the dock compact section shows up to 4.
- Provider differences are shown on cards as `configured provider → actual provider`. Model status is based on the model name; a provider switch alone does not create a `fallback` model status.
- Fallback detection compares configured and actual model names from stored data. It does not inspect HTTP responses, quota errors, or routing internals, so an intentionally chosen model can appear as a fallback if the profile config or task override was not updated.

### Alert types and delivery

Alerts fire on **state transitions** between successful polls of the same board. The first snapshot after load, registration, or a board change establishes a baseline and does not emit transition alerts.

| Alert type | Trigger |
| :--- | :--- |
| `stalled` | A flow becomes stalled under the current thresholds. |
| `fallback` | A new fallback alert key appears (profile, actual model, and timestamp/session/task identity). |
| `blocked` | A profile gains a newly blocked task ID or its blocked count increases. |
| `done` | The board's completed task count increases; the body reports the number completed for the whole board. |
| `allDone` | The previous snapshot had open tasks and the current `total_open` is zero, alongside a completion increase. |
| `subagent` | A subagent with a session ID appears that was not present in the previous snapshot. |
| `highBurn` | A flow crosses either the total-token or context-token threshold. |
| `possibleLoop` | A flow gains a non-empty `loop_reason` or its reason changes. |

Delivery uses `ctx.os.notify` when available and, for most alert types, `ctx.pet.say` with an `info`/`wait`/`error` tone. Both calls are feature-detected and failure-tolerant. Alert preferences are stored per device under the plugin storage key `alertPreferences`; the settings tab can disable any alert type, adjust thresholds, or mute specific profiles. Muting a profile suppresses that profile's alerts, but **does not mute board-wide `done` and `allDone` alerts**. Alert preferences are local to the device/browser and are not shared with the gateway or other devices.

The plugin is observability-only: **it never stops, retries, requeues, edits, or unblocks workers**.

## Activity and usage history

The **Activity** and **Usage** tabs request history from the gateway when opened and when the period, board, or refresh control changes. Demo mode uses its synthetic in-memory history instead.

- **Periods:** last 24 hours, 7 days, 14 days, or 30 days. The default desktop view is 7 days. The API accepts `days` from 1 to 30.
- **Board scope:** requests are scoped to the selected board; a board mismatch is treated as an error rather than falling back to another board.
- **Activity** is a metadata-only timeline: timestamp, agent profile, task ID, and event kind such as `created`, `claimed`, `completed`, `blocked`, or `owner_admitted` (displayed as session linked when known, otherwise the raw kind). Event payloads are not returned. The first 20 entries are shown directly; older entries are behind an **Older activity** disclosure.
- **Usage** summarizes tokens, estimated cost, sessions, API calls, cached tokens, and recorded duration; shows daily token bars grouped by **UTC date of session start**, a by-model comparison, and a by-agent comparison. Sessions without a finite cost estimate are counted separately and the cost total includes only available estimates.
- **Agent filter** narrows both timeline and usage tables to one profile; **Export CSV** downloads the current filtered selection in the browser. CSV cells are quoted, stripped of control characters, prefixed with a BOM, and neutralized against spreadsheet formula prefixes.

### Limits and partial history

History is intentionally bounded so it does not load or block a live board:

- At most **500 events** and **200 runs** are read per request; marker rows for `owner_admitted` are also capped at 200.
- Usage scans up to **32 profiles** and up to **400 candidate sessions per profile**, with a 1-second time budget per request. More than 500 usage rows are truncated.
- Session-to-task linking tries `owner_admitted` markers first, then session IDs found in the last 64 KiB of the worker's `<task_id>.log`, then run-interval matching for legacy logs. A legacy log can contain several attempts, so sessions are accepted only when they map to a single task.
- Missing tables/columns, unknown schema shapes, unparseable records, missing profile databases, or truncation set `partial: true`. The UI shows **Partial history: some records may be missing**.
- The collector returns event metadata and bounded numeric usage, not message bodies, prompts, or tool arguments.
- Cost is an estimate based on the stored fields; totals are assigned to the UTC date the session started and are **not split across days**, so the first and last bars can be partial days.
- A board with no history schema still returns a successful partial response rather than inventing data.

## Languages and localization

- **English is the default** for CLI, slash commands, Dashboard, and Desktop.
- **Portuguese (`pt` / pt-BR) is an option**, never the implicit default:
  - Desktop follows the host locale through `ctx.i18n`, or the plugin's `EN`/`PT` button. The choice is stored per device and updates registered strings.
  - Dashboard follows the host locale when available, otherwise English, and has an `EN`/`PT` toggle stored in local storage.
  - CLI/slash output accepts `--locale pt`, `--lang pt`, `/radar lang=pt`, or `/radar locale=pt`.
  - CLI locale resolution order is: explicit argument, `HERMES_TEAM_RADAR_LOCALE`, `HERMES_LOCALE`, then `en`. Values starting with `pt` select Portuguese; everything else selects English.
- Collector JSON keys and values (such as `model_status`, task status, and `loop_reason`) are stable English identifiers regardless of display language. Only presentation text is translated.

## Architecture and data flow

```mermaid
flowchart LR
    subgraph Local["Hermes home (read-only)"]
        K[(kanban.db<br/>?mode=ro)]
        S[(profiles/*/state.db<br/>?mode=ro)]
        C[(profiles/*/config.yaml<br/>parsed read-only)]
        L[worker logs<br/>last 64 KiB]
    end

    K --> COL[collector.py]
    S --> COL
    C --> COL
    L --> COL

    COL --> CLI["/radar &amp; hermes radar"]
    COL --> API["Dashboard API<br/>/live · /boards · /history"]

    API --> DASH[Dashboard tab<br/>/team-radar]
    API -->|ctx.rest| DESK[Desktop plugin<br/>full page · dock · title bar · status bar]
    DESK --> NOTIFY["ctx.os.notify<br/>ctx.pet.say"]
    DESK --> STORE[(plugin storage<br/>locale · dock mode · alert prefs)]
```

The collector opens SQLite databases with `?mode=ro` and a short busy timeout, sets progress-handler deadlines for bounded queries, and closes every connection. It resolves the active Hermes home per call. The Dashboard API mounts under `/api/plugins/hermes-team-radar/`; the Desktop plugin talks to that API through the host SDK, not direct database access on the client.

## Board resolution and host integration details

These details matter when diagnosing “board not found” or empty data:

- **Hermes home:** resolved per call through `hermes_constants.get_hermes_home()`, with a fallback to `HERMES_HOME` or `~/.hermes` outside the Hermes runtime. When invoked from a secondary profile under `<root>/profiles/<name>` and that profile has no local Kanban store, the collector walks up to the root Hermes home.
- **Default board:** `<root>/kanban.db`, with legacy fallback `<root>/kanban/kanban.db`. Its logs are `<root>/kanban/logs`.
- **Named boards:** `<root>/kanban/boards/<slug>/kanban.db`, with logs in the sibling `logs/` directory.
- **Current board:** read from `<root>/kanban/current` (a plain-text slug file or a symlink). With no explicit board argument, `HERMES_KANBAN_BOARD` is honored before the current-board file. Explicit `--board` / `/radar <slug>` arguments take precedence.
- **Slug validation:** board names must match `^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$` and must resolve to a discovered board before any path is opened. Unknown slugs and traversal strings are rejected; case is preserved as discovered.
- **Config parsing:** `config.yaml` is parsed with `hermes_yaml.safe_load` when Hermes provides it, falling back to PyYAML outside the runtime. The collector reads model default/model/provider, `fallback_providers`, and `auxiliary` entries; it does not expose secrets.
- **Windows PID probe:** on POSIX, liveness uses `os.kill(pid, 0)`, which sends no signal. On Windows it uses `OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION)` and `GetExitCodeProcess` with `STILL_ACTIVE`; access denied is treated as alive and it never calls `os.kill`. If a probe is unavailable, liveness is `null` and does not by itself flag a stall.
- **Title bar:** the toggle registers in `TITLEBAR_AREAS.right`, avoiding non-renderable title bar areas.
- **No raw browser fetch:** Desktop uses `ctx.rest`; Dashboard uses `SDK.fetchJSON` or `SDK.authedFetch`. The UIs do not call an arbitrary unauthenticated URL.

## Privacy, security, and read-only access

- **Read-only databases:** every SQLite connection uses a file URI with `?mode=ro` and `uri=True`. The collector never creates, migrates, updates, or deletes rows in `kanban.db` or `state.db`.
- **Bounded reads:** task lookups exclude archived tasks and cap recent runs and events; message/tool scans are recent-window and length-bounded; worker logs are read only from the last 64 KiB; history has event/run/profile/time caps. Query deadlines prevent long-running reads from holding a board.
- **What is read:** task rows and status counts, task runs, task events (block reasons and owner-admitted session markers), task links, profile session rows and recent tool metadata, subagent child rows, profile model config, and worker-log session lines. Task titles, profile names, tool names, block reasons, and token/cost metrics are shown in the UI. Tool arguments and tool result content are used only to compute a loop heuristic in memory and are not returned.
- **No network exfiltration:** the collector makes no outbound network requests, runs no shell commands, downloads no code, and has no telemetry. The UIs only call the local Hermes gateway plugin endpoints through the host SDK (or the local device's gateway).
- **No credential reads:** the plugin does not read `.env`, token stores, API keys, or assistant message content for display. It reads model/provider names from config and metrics from session rows.
- **Local state only:** display preferences (dock mode, locale, alert limits, disabled alert types, muted profiles) are stored in host plugin storage / browser local storage on the device. CSV export is generated locally in the browser. None of these are uploaded.
- **No host modifications:** no core overrides or monkey patches; the plugin is a standalone manifest-v2 plugin with `provides_commands: [radar]` and `provides_tools: []`.
- **No actions:** there are no buttons or APIs to modify tasks, retry workers, or send prompts. Observability only.

## Limitations and compatibility

- **Version pairing:** keep the gateway plugin and the Desktop UI on the same version. **All active boards** needs a 0.5.0 gateway and says so when it is missing. Activity and Usage need the `/history` API from 0.4.0 or later.
- **Refresh delay:** a quiet board or hidden window is checked less often, so new work and alerts can arrive up to 30 seconds late.
- **Dock default:** with no stored preference, the dock starts in `Hidden`, not `Auto`.
- **Heuristic signals:** fallback, stall, burn, and loop signals are derived from stored rows and configs; they can false-positive or false-negative. They are not proof of a fault and never trigger automatic intervention.
- **Session linking:** task telemetry depends on session ownership markers, worker logs, or nearest-session matching. Workers launched without accessible profile state or with a different session-source value can show unknown model/token data rather than a fallback flag.
- **History bounds:** 500 events, 200 runs, 32 profiles, 400 candidate sessions per profile, 1-second budget, and a 64 KiB log tail mean busy boards can return partial data. Totals are by session start date in UTC, not split across days.
- **Costs:** estimated from stored session fields and may be missing for some sessions; totals include only available numeric estimates.
- **Display scope:** Desktop has the four tabs and preferences; the Dashboard tab is the simpler KPI/flow view. Alert notification paths require Desktop host support (`ctx.os.notify`, optional `ctx.pet.say`).
- **Language scope:** only English and Portuguese are supported. Other locales fall back to English.
- **Windows:** the Windows PID path is implemented with ctypes `OpenProcess`/`GetExitCodeProcess` and covered by a unit test that forbids `os.kill` on `win32`; this workspace did not run it on a physical Windows host.

## Development and validation

Tests use synthetic databases and VM harnesses; they do not require a real Hermes board or profile.

```bash
# Python collector and history tests
python3 -m unittest discover -s tests -p 'test_*.py' -v

# Check Desktop plugin syntax
node --input-type=module --check < desktop/plugin.js

# JavaScript tests: health priority, demo isolation, polling guards, dock/status behavior, refresh pace, alerts, history UI
node --test tests/*.mjs

# Validate the Hermes plugin manifest and structure (when the Hermes CLI is available)
hermes plugins validate .
```

Repository layout:

| Path | Purpose |
| :--- | :--- |
| `collector.py` | Read-only SQLite/config/log collector, board resolution, history aggregation, loop heuristics. |
| `commands.py` | Slash and CLI handlers, locale selection, text/JSON formatting. |
| `dashboard/plugin_api.py` | FastAPI routes for `/boards`, `/live`, `/history`. |
| `dashboard/dist/` | Dashboard tab UI and styles. |
| `desktop/plugin.js` | Desktop/Webapp plugin: page, dock, title bar, status bar, popover, alerts, insights. |
| `plugin.yaml` | Hermes manifest (`manifest_version: 2`, version, command). |
| `install.sh` | Local symlink installer for plugin, Dashboard, and Desktop directories. |
| `docs/` | This manual and the images. |
| `tests/` | Python collector/history tests and Node tests for UI behavior and alerts. |

Run the suites above before relying on a specific result for your checkout.
