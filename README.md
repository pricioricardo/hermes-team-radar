# hermes-team-radar

Live, read-only observability radar for **Hermes Agent** multi-agent teams and Kanban boards.

## Features

- **Docked right pane + full `/team-radar` page + statusbar chip + titlebar toggle** (`@hermes/plugin-sdk`)
  - `Auto` mode opens the side pane automatically while workers are `running` or `blocked` and collapses when idle.
  - 1-click toggle button in the top-right titlebar (`◫ Radar`), panel header (`×`), statusbar, and `⌘K` command palette.
- **Real vs. configured model & provider visibility** — flags silent model/provider fallbacks (`expected → actual`), per-task overrides, and auxiliary models.
- **Full session token telemetry** — total tokens consumed (`tot`), active context window (`ctx`), `in`/`out`, `cache`, `think` (reasoning), API calls, tool calls, and cost.
- **Subagent X-ray** — lists active and finished subagents with `provider/model`, status, and tool counts so you can verify fast/standard delegation live.
- **Stall & high-burn detection** — flags workers with stale heartbeats (`>= 3m`) or dead PIDs (`STALLED`) and high token consumption (`HIGH BURN`), with deduplicated native OS notifications (`ctx.os.notify`) and optional pet alerts (`ctx.pet.say`).
- **Expandable blocked-task details** — click any blocked task to inspect the exact block reason and copy its `#task_id` in one click.
- **Bilingual UI (`en` + `pt-BR`)** via `ctx.i18n.register`.
- **Strictly read-only & zero core overrides** — opens `kanban.db` and profile `state.db` files exclusively in SQLite read-only URI mode (`?mode=ro`). Passes `hermes plugins validate`.

## Install

```bash
hermes plugins install https://github.com/pricioricardo/hermes-team-radar
hermes plugins enable hermes-team-radar
```

Or install from a local checkout:

```bash
git clone https://github.com/pricioricardo/hermes-team-radar.git
cd hermes-team-radar
./install.sh
hermes plugins enable hermes-team-radar
```

For Hermes Desktop connected to a remote gateway, copy `desktop/plugin.js` into your local `~/.hermes/desktop-plugins/hermes-team-radar/plugin.js` and run `⌘K → Reload desktop plugins`.

## Usage

- **Desktop App:** click `◫ Radar` in the top-right titlebar, use `⌘K → Team Radar`, or open **Team Radar** in the sidebar.
- **Chat slash command:** `/radar [board] [json|boards|help]`
- **CLI:** `hermes radar --board <slug>` (supports `--json` and `--boards`)

## Validation & Tests

```bash
python3 -m unittest discover -s tests -p 'test_*.py' -v
node --check desktop/plugin.js
hermes plugins validate .
```
