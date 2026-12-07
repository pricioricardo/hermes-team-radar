# hermes-team-radar

Live, read-only team radar plugin for **Hermes Agent** Kanban boards.

Shows at a glance:
- Which team profiles are **working**, **blocked**, **ready**, or **idle**
- Which **task** and **worker PID** each active agent is running
- **Configured vs. actual model** (flagging silent **fallbacks**, per-task overrides, and auxiliary models)
- **Recent tool calls** and active **subagents**

Zero core modifications. Opens `kanban.db` and profile `state.db` files strictly in SQLite read-only URI mode (`?mode=ro`).

## Install

```bash
git clone https://github.com/pricioricardo/hermes-team-radar.git
cd hermes-team-radar
./install.sh
hermes plugins enable hermes-team-radar
```

## Usage

- **Chat slash command:** `/radar [board] [json|boards|help]`
- **CLI:** `hermes radar --board suaterapia` (or `--json`, `--boards`)
- **Web Dashboard:** open the **Team Radar** tab in `hermes dashboard` (auto-refreshes every 3s)
