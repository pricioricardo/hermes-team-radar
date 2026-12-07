/**
 * Hermes Desktop / Webapp plugin for hermes-team-radar.
 *
 * Plain ESM, loaded uncompiled by Hermes Desktop and Hermes Webapp
 * (/api/desktop-plugins/*). Uses ctx.rest(...) -> /api/plugins/hermes-team-radar/*.
 */

import {
  host,
  ROUTES_AREA,
  SIDEBAR_NAV_AREA,
  STATUSBAR_AREAS,
} from "@hermes/plugin-sdk";
import { useCallback, useEffect, useRef, useState } from "react";
import { jsx, jsxs } from "react/jsx-runtime";

const ID = "hermes-team-radar";
const ROUTE_PATH = "/team-radar";

function fmtDuration(sec) {
  if (sec == null) return "?";
  const s = Math.max(0, Math.floor(sec));
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.floor(s / 60)}m${String(s % 60).padStart(2, "0")}s`;
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return `${h}h${String(m).padStart(2, "0")}m`;
}

function fmtTs(ts) {
  if (!ts) return "";
  try {
    return new Date(ts * 1000).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  } catch {
    return "";
  }
}

function stateColors(state) {
  switch (state) {
    case "working":
      return { dot: "#10b981", badgeBg: "rgba(16,185,129,0.14)", badgeFg: "#34d399", border: "rgba(16,185,129,0.35)" };
    case "blocked":
      return { dot: "#f59e0b", badgeBg: "rgba(245,158,11,0.14)", badgeFg: "#fbbf24", border: "rgba(245,158,11,0.35)" };
    case "ready":
      return { dot: "#38bdf8", badgeBg: "rgba(56,189,248,0.14)", badgeFg: "#38bdf8", border: "rgba(56,189,248,0.35)" };
    default:
      return { dot: "#6b7280", badgeBg: "rgba(107,114,128,0.14)", badgeFg: "#9ca3af", border: "rgba(255,255,255,0.1)" };
  }
}

function modeBadgeStyle(mode) {
  if (mode === "fallback") {
    return { background: "rgba(239,68,68,0.16)", color: "#f87171", border: "1px solid rgba(239,68,68,0.35)" };
  }
  if (mode === "override") {
    return { background: "rgba(245,158,11,0.16)", color: "#fbbf24", border: "1px solid rgba(245,158,11,0.35)" };
  }
  if (mode === "primary") {
    return { background: "rgba(16,185,129,0.14)", color: "#34d399", border: "1px solid rgba(16,185,129,0.3)" };
  }
  return { background: "rgba(107,114,128,0.14)", color: "#9ca3af", border: "1px solid rgba(255,255,255,0.12)" };
}

function MemberCard({ m }) {
  const colors = stateColors(m.state);
  const active = m.active_session;
  const model = active && active.model ? active.model : null;
  const mode = (active && active.model_mode) || "unknown";
  const tools = (active && active.recent_tools) || [];
  const subagents = m.subagents || [];
  const task = m.task;

  return jsxs("div", {
    className: "rounded-lg border p-3 flex flex-col gap-2 bg-(--ui-bg-elevated,rgba(255,255,255,0.03))",
    style: { borderColor: colors.border },
    children: [
      jsxs("div", {
        className: "flex items-center justify-between gap-2",
        children: [
          jsxs("div", {
            className: "flex items-center gap-2 min-w-0",
            children: [
              jsx("span", {
                style: {
                  width: 9,
                  height: 9,
                  borderRadius: "9999px",
                  background: colors.dot,
                  flexShrink: 0,
                  boxShadow: m.state === "working" ? "0 0 0 3px rgba(16,185,129,0.22)" : "none",
                },
              }),
              jsx("span", { className: "font-semibold text-sm truncate", children: m.profile }),
              m.role && jsx("span", {
                className: "text-xs text-(--ui-text-tertiary,#9ca3af) truncate",
                children: m.role,
              }),
            ],
          }),
          jsx("span", {
            className: "text-[11px] font-semibold uppercase px-2 py-0.5 rounded-full shrink-0",
            style: { background: colors.badgeBg, color: colors.badgeFg },
            children: m.state,
          }),
        ],
      }),

      task && jsxs("div", {
        className: "text-xs rounded border border-white/10 px-2.5 py-1.5 bg-black/15",
        children: [
          jsxs("div", {
            className: "flex items-center gap-1.5 font-medium",
            children: [
              jsx("code", { className: "text-[11px] opacity-80", children: `#${task.id}` }),
              jsx("span", { className: "truncate", children: task.title }),
            ],
          }),
          jsxs("div", {
            className: "text-[11px] text-(--ui-text-tertiary,#9ca3af) mt-0.5 flex flex-wrap gap-2",
            children: [
              jsx("span", { children: `status: ${task.status}` }),
              task.worker_pid && jsx("span", { children: `pid: ${task.worker_pid}` }),
              task.age_seconds != null && jsx("span", { children: `up: ${fmtDuration(task.age_seconds)}` }),
            ],
          }),
          task.block_reason && jsx("div", {
            className: "text-[11px] text-amber-400 mt-1",
            children: `Blocked: ${task.block_reason}`,
          }),
        ],
      }),

      jsxs("div", {
        className: "text-xs flex flex-wrap items-center gap-1.5",
        children: [
          jsx("span", { className: "text-(--ui-text-tertiary,#9ca3af)", children: "Model:" }),
          jsx("code", { className: "text-[11px] px-1.5 py-0.5 rounded bg-white/5", children: m.configured_model || "?" }),
          model && model !== m.configured_model && jsxs("span", {
            className: "flex items-center gap-1.5",
            children: [
              jsx("span", { children: "→" }),
              jsx("code", { className: "text-[11px] px-1.5 py-0.5 rounded bg-white/10 font-semibold", children: model }),
            ],
          }),
          active && jsx("span", {
            className: "text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded-full",
            style: modeBadgeStyle(mode),
            children: mode,
          }),
        ],
      }),

      subagents.length > 0 && jsxs("div", {
        className: "border-t border-white/10 pt-2",
        children: [
          jsx("div", {
            className: "text-[10px] uppercase tracking-wider text-(--ui-text-tertiary,#9ca3af) mb-1",
            children: `Subagents (${subagents.length})`,
          }),
          subagents.map((s, idx) =>
            jsxs("div", {
              className: "text-xs flex items-center justify-between gap-2 py-0.5",
              children: [
                jsx("span", { className: "truncate", children: s.goal || s.id }),
                jsx("span", {
                  className: "text-[11px] text-(--ui-text-tertiary,#9ca3af) shrink-0",
                  children: `${s.model || "?"} · ${s.status || "active"}`,
                }),
              ],
            }, s.id || idx)
          ),
        ],
      }),

      tools.length > 0 && jsxs("div", {
        className: "border-t border-white/10 pt-2",
        children: [
          jsx("div", {
            className: "text-[10px] uppercase tracking-wider text-(--ui-text-tertiary,#9ca3af) mb-1",
            children: "Recent tools",
          }),
          tools.slice(-4).reverse().map((t, idx) =>
            jsxs("div", {
              className: "text-[11px] font-mono flex items-center gap-1.5 py-0.5 truncate",
              children: [
                jsx("span", { className: "text-(--ui-text-tertiary,#9ca3af)", children: fmtTs(t.ts) }),
                jsx("span", { className: "font-semibold", children: t.name }),
                t.status && jsx("span", { className: "opacity-70", children: `(${t.status})` }),
              ],
            }, idx)
          ),
        ],
      }),
    ],
  });
}

function TeamRadarPage({ ctx }) {
  const [boards, setBoards] = useState([]);
  const [selectedBoard, setSelectedBoard] = useState("");
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const boardRef = useRef("");
  boardRef.current = selectedBoard;

  const fetchData = useCallback(async (boardOverride) => {
    try {
      const b = boardOverride !== undefined ? boardOverride : boardRef.current;
      const qs = b ? `?board=${encodeURIComponent(b)}` : "";
      const res = await ctx.rest(`/live${qs}`);
      setData(res);
      setError(null);
      if (!b && res && res.board) {
        setSelectedBoard(res.board);
      }
    } catch (e) {
      setError(e && e.message ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, [ctx]);

  useEffect(() => {
    let cancelled = false;
    ctx.rest("/boards")
      .then((res) => {
        if (!cancelled && res && Array.isArray(res.boards)) {
          setBoards(res.boards);
        }
      })
      .catch(() => {});
    fetchData();
    const timer = setInterval(() => fetchData(), 3000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [ctx, fetchData]);

  const counts = (data && data.counts) || {};
  const members = (data && data.members) || [];
  const switches = (data && data.model_switches) || [];

  return jsxs("div", {
    className: "h-full overflow-y-auto p-5 max-w-6xl mx-auto flex flex-col gap-4",
    children: [
      jsxs("div", {
        className: "flex flex-wrap items-center justify-between gap-3",
        children: [
          jsxs("div", {
            children: [
              jsx("h1", { className: "text-lg font-semibold", children: "Team Radar" }),
              jsx("div", {
                className: "text-xs text-(--ui-text-tertiary,#9ca3af)",
                children: data && data.board
                  ? `Board: ${data.board} · ${data.generated_at ? fmtTs(data.generated_at) : "live"} (3s poll)`
                  : "Live read-only view of Kanban agents, models, subagents & tools",
              }),
            ],
          }),
          jsxs("div", {
            className: "flex items-center gap-2",
            children: [
              boards.length > 0 && jsx("select", {
                value: selectedBoard || (data && data.board) || "",
                onChange: (e) => {
                  const next = e.target.value;
                  setSelectedBoard(next);
                  fetchData(next);
                },
                className: "text-xs rounded border border-white/15 bg-black/25 px-2.5 py-1.5",
                children: boards.map((b) =>
                  jsx("option", { value: b.slug, children: b.slug }, b.slug)
                ),
              }),
              jsx("button", {
                type: "button",
                onClick: () => fetchData(),
                className: "text-xs rounded border border-white/15 px-2.5 py-1.5 hover:bg-white/5 cursor-pointer",
                children: "Refresh",
              }),
            ],
          }),
        ],
      }),

      jsxs("div", {
        className: "flex flex-wrap gap-2 text-xs",
        children: [
          jsx("span", { className: "px-2.5 py-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 text-emerald-300", children: `Working: ${counts.working || 0}` }),
          jsx("span", { className: "px-2.5 py-1 rounded-full border border-amber-500/30 bg-amber-500/10 text-amber-300", children: `Blocked: ${counts.blocked || 0}` }),
          jsx("span", { className: "px-2.5 py-1 rounded-full border border-sky-500/30 bg-sky-500/10 text-sky-300", children: `Ready: ${counts.ready || 0}` }),
          jsx("span", { className: "px-2.5 py-1 rounded-full border border-white/15 bg-white/5 text-(--ui-text-tertiary,#9ca3af)", children: `Idle: ${counts.idle || 0}` }),
          (counts.fallback || 0) > 0 && jsx("span", {
            className: "px-2.5 py-1 rounded-full border border-red-500/40 bg-red-500/15 text-red-300 font-semibold",
            children: `Fallback active: ${counts.fallback}`,
          }),
        ],
      }),

      error && jsx("div", {
        className: "text-xs rounded border border-red-500/40 bg-red-500/10 text-red-300 px-3 py-2",
        children: `Team Radar API error: ${error}`,
      }),

      loading && !data && jsx("div", {
        className: "text-xs text-(--ui-text-tertiary,#9ca3af) py-8 text-center",
        children: "Loading Team Radar…",
      }),

      data && !data.ok && jsx("div", {
        className: "text-xs rounded border border-amber-500/40 bg-amber-500/10 text-amber-200 px-3 py-2",
        children: data.error || "No Kanban board data found.",
      }),

      members.length > 0 && jsx("div", {
        className: "grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3",
        children: members.map((m) => jsx(MemberCard, { m }, m.profile)),
      }),

      switches.length > 0 && jsxs("div", {
        className: "rounded-lg border border-white/10 p-3 bg-white/[0.02]",
        children: [
          jsx("div", {
            className: "text-xs font-semibold mb-2",
            children: "Recent model switches / fallbacks",
          }),
          switches.slice(-8).reverse().map((sw, idx) =>
            jsxs("div", {
              className: "text-xs flex flex-wrap items-center gap-2 py-1 border-t border-white/5 first:border-t-0",
              children: [
                jsx("span", { className: "text-(--ui-text-tertiary,#9ca3af) font-mono", children: fmtTs(sw.ts) }),
                jsx("strong", { children: sw.profile }),
                jsx("span", { children: `${sw.configured} → ${sw.actual}` }),
              ],
            }, idx)
          ),
        ],
      }),
    ],
  });
}

function RadarStatusChip({ ctx }) {
  const [summary, setSummary] = useState(null);

  useEffect(() => {
    let cancelled = false;
    const poll = () => {
      ctx.rest("/live")
        .then((res) => { if (!cancelled && res && res.ok) setSummary(res); })
        .catch(() => {});
    };
    poll();
    const t = setInterval(poll, 6000);
    return () => { cancelled = true; clearInterval(t); };
  }, [ctx]);

  const counts = (summary && summary.counts) || {};
  const working = counts.working || 0;
  const fallback = counts.fallback || 0;
  const label = summary
    ? `Radar ${working}/${(summary.members || []).length}${fallback ? ` !${fallback}` : ""}`
    : "Radar";

  return jsx("button", {
    type: "button",
    onClick: () => host.navigate(ROUTE_PATH),
    title: "Open Team Radar",
    className: "px-1.5 text-[0.6875rem] text-(--ui-text-tertiary,#9ca3af) hover:text-(--ui-text-primary,#f3f4f6) cursor-pointer",
    children: label,
  });
}

export default {
  id: ID,
  name: "Team Radar",
  defaultEnabled: true,
  register(ctx) {
    ctx.registerMany([
      {
        id: "page",
        area: ROUTES_AREA,
        data: { path: ROUTE_PATH },
        render: () => jsx(TeamRadarPage, { ctx }),
      },
      {
        id: "nav",
        area: SIDEBAR_NAV_AREA,
        order: 85,
        data: {
          path: ROUTE_PATH,
          label: "Team Radar",
          codicon: "pulse",
        },
      },
      {
        id: "status",
        area: STATUSBAR_AREAS.right,
        order: 125,
        render: () => jsx(RadarStatusChip, { ctx }),
      },
    ]);
  },
};
