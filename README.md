<div align="center">

🌐 **English** · [Português (BR)](README.pt-BR.md)

![Hermes Team Radar: the full page next to a pinned pane with running workers from two boards](docs/images/en/hero.png)

# 📡 Hermes Team Radar

**See what your Hermes Agent team is doing right now, without touching its work.**

[![Version 0.5.0](https://img.shields.io/badge/version-0.5.0-10b981?style=flat-square)](CHANGELOG.md)
[![Hermes 0.23.0 or later](https://img.shields.io/badge/Hermes-%E2%89%A5%200.23.0-6366f1?style=flat-square)](plugin.yaml)
[![Read-only](https://img.shields.io/badge/data-read--only-14b8a6?style=flat-square)](docs/MANUAL.md#privacy-security-and-read-only-access)
[![English and Portuguese](https://img.shields.io/badge/languages-EN%20%C2%B7%20PT--BR-f59e0b?style=flat-square)](docs/MANUAL.md#languages-and-localization)
[![MIT license](https://img.shields.io/badge/license-MIT-64748b?style=flat-square)](LICENSE)

[Install](#install) · [Tour](#tour) · [Manual](docs/MANUAL.md) · [Changelog](CHANGELOG.md) · [Marketplace](https://hermesagent.com/marketplace/hermes-team-radar)

</div>

---

## What it answers

| Question | Where you see it |
| :--- | :--- |
| Who is working, on which task, and for how long? | Running cards, in the pane and on the full page |
| Did an agent **silently switch** to another model or provider? | `FALLBACK` badge and model switch alerts |
| Is a worker stuck, dead, or going in circles? | `STALLED` and possible-loop warnings |
| How many tokens is this using, and at what estimated cost? | Technical details and the **Usage** tab |
| What is blocked, and why? | Blocked section, with the reason and task ID |
| What happened over the last 30 days? | **Activity** and **Usage** tabs, with CSV export |

## New in 0.5.0

<table>
<tr>
<td width="42%"><img src="docs/images/en/boards.png" alt="Pinned pane with running workers grouped under two boards" /></td>
<td valign="top">

### All active boards

Pin the pane and check **All active boards** to follow running workers from every board, grouped by board. Contributed by [@copystring](https://github.com/copystring) in [#1](https://github.com/pricioricardo/hermes-team-radar/pull/1).

### Adaptive refresh

The Desktop plugin checks every **5 seconds** while workers run, every **15** when the board is quiet, and up to every **30** while the window is hidden. It refreshes as soon as you come back.

[See the refresh pace →](docs/MANUAL.md#refresh-pace)

</td>
</tr>
</table>

## Install

You need Hermes Agent **0.23.0 or later**.

```bash
hermes plugins install hermes-team-radar --enable
```

Then open **Team Radar** in the Hermes Desktop sidebar, or run `/radar` in chat. No workers running? Choose **Start demo** to explore with simulated data.

> [!NOTE]
> The catalog installs a reviewed commit, so a new release can take a few days to arrive there. To get it sooner, [install from a clone](docs/MANUAL.md#install-from-a-local-clone).
>
> Is Hermes Desktop connected to a remote gateway? [Update both sides together](docs/MANUAL.md#hermes-desktop-connected-to-a-remote-gateway).

## Tour

![Tour of the Overview, All active boards, Activity, Usage, Alerts, technical details, health, and Dashboard views](docs/images/radar-tour.gif)

| Overview | Usage |
| :---: | :---: |
| ![Overview with counters, running tasks, and agents](docs/images/en/overview.png) | ![Usage summary, daily bars, and model and agent breakdowns](docs/images/en/usage.png) |
| **Activity** | **Alerts** |
| ![Activity timeline with period and agent filters](docs/images/en/activity.png) | ![Alert types, thresholds, and muted profiles](docs/images/en/alerts.png) |

<details>
<summary><b>More screenshots</b>: pane, technical details, health, status bar, Dashboard, and demo</summary>

<br/>

| Side pane | Technical details | Health warnings |
| :---: | :---: | :---: |
| ![Side pane for one board](docs/images/en/dock.png) | ![Token, tool, and subagent details](docs/images/en/details.png) | ![Possible loop, stalled worker, and blocked task](docs/images/en/health.png) |

**Status bar card**

![Status bar card with running agents and totals](docs/images/en/popover.png)

**Dashboard tab**

![Dashboard tab with live flow, team members, and model switch alerts](docs/images/en/dashboard.png)

**Demo mode**

![Demo mode with simulated agents](docs/images/en/demo.png)

</details>

<sub>All images show the real plugin components with synthetic data. They do not show a live Hermes host, board, or profile.</sub>

## Where to use it

| Place | What you get |
| :--- | :--- |
| **Hermes Desktop and Webapp** | Side pane (`Auto`, `Pinned`, or `Hidden`), full page, title bar button, status bar card, and alerts |
| **Dashboard** | **Team Radar** tab with live flow, team, and model switches |
| **Chat** | `/radar`, `/radar my-board`, `/radar boards` |
| **Terminal** | `hermes radar`, with `--board`, `--json`, and `--locale pt` |

## Safe by design

- **Read-only.** Databases are opened with `?mode=ro`. The plugin never stops, retries, or edits a worker or task.
- **Local.** No external network calls and no telemetry.
- **Private.** It does not read credentials, and it never shows prompts, tool arguments, or tool output.

Loop, stall, and model switch warnings are heuristics, so treat them as a reason to look, not as proof. Costs are estimates. [Read the details and limits →](docs/MANUAL.md#limitations-and-compatibility)

## Manual

| Topic | Topic |
| :--- | :--- |
| [Installation](docs/MANUAL.md#installation) | [Activity and usage history](docs/MANUAL.md#activity-and-usage-history) |
| [Views and pane modes](docs/MANUAL.md#views-and-interfaces) | [Architecture](docs/MANUAL.md#architecture-and-data-flow) |
| [Health statuses](docs/MANUAL.md#health-statuses) | [Board not found?](docs/MANUAL.md#board-resolution-and-host-integration-details) |
| [Thresholds and alerts](docs/MANUAL.md#thresholds-signals-and-alerts) | [Development and tests](docs/MANUAL.md#development-and-validation) |

## Contributing

Issues and pull requests are welcome in English or Portuguese. Please include tests for behavior changes; [this section](docs/MANUAL.md#development-and-validation) shows how to run them.

Thanks to [@copystring](https://github.com/copystring) for **All active boards**.

## License

[MIT](LICENSE). Built by [@pricioricardo](https://github.com/pricioricardo) for the Hermes Agent community.
