/**
 * Hermes Desktop / Webapp plugin for hermes-team-radar.
 *
 * Plain ESM, loaded uncompiled by Hermes Desktop and Hermes Webapp
 * (/api/desktop-plugins/*). Uses ctx.rest(...) -> /api/plugins/hermes-team-radar/*.
 */

import {
  atom,
  host,
  PANES_AREA,
  Popover,
  PopoverContent,
  PopoverTrigger,
  ROUTES_AREA,
  SIDEBAR_NAV_AREA,
  STATUSBAR_AREAS,
  Tip,
  TITLEBAR_AREAS,
  useValue,
} from "@hermes/plugin-sdk";
import { useCallback, useEffect, useState } from "react";
import { jsx, jsxs } from "react/jsx-runtime";

const ID = "hermes-team-radar";
const ROUTE_PATH = "/team-radar";
const DOCK_MODES = ["auto", "always", "hidden"];

const I18N_BUNDLES = {
  en: {
    auto: "Auto",
    always: "Pinned",
    hidden: "Hidden",
    runningSection: "Running",
    blockedSection: "Blocked",
    teamSection: "Team",
    agentsSection: "Agents",
    fallbacksSection: "Fallbacks",
    fallbacks24hTitle: "Fallback / model switch alerts (24h)",
    noActive: "No active Kanban workers.",
    noBoardData: "No Kanban board data found.",
    loading: "Loading Team Radar…",
    updated: "Updated",
    refresh: "Refresh",
    refreshNow: "Refresh now",
    showIdle: "Idle",
    hideIdle: "Hide idle",
    showBtn: "Show",
    hideBtn: "Hide",
    now: "Now",
    modelLabel: "Model:",
    providerLabel: "Provider",
    providerSwitched: "Provider switched",
    subagents: "Subagents",
    active: "active",
    activePlural: "active",
    done: "done",
    stalled: "STALLED",
    highBurn: "HIGH BURN",
    copyId: "Copy ID",
    copied: "Copied",
    noBlockReason: "No block reason recorded.",
    deadSuffix: " (dead)",
    hbAgo: "ago",
    totalSessionTokens: "Total session tokens",
    currentContext: "Current context (prompt_tokens)",
    lastSession: "Last session",
    activeSession: "Active session",
    dockModeAria: "Team Radar side pane mode",
    dockAutoTip: "Open side pane automatically when Kanban agents are running or blocked",
    dockAlwaysTip: "Keep side pane always open",
    dockHiddenTip: "Hide side pane",
    subtitleDefault: "Live view of agents, tasks, runtime, tokens, context, and tools",
    sidePaneLabel: "Side pane:",
    runningTasks: "Running tasks",
    kpiRunning: "Running",
    kpiBlocked: "Blocked",
    kpiReady: "Ready",
    kpiTodo: "Todo",
    kpiDone: "Done",
    shortRun: "run",
    shortBlocked: "blk",
    shortReady: "Ready",
    shortQueued: "queue",
    shortDone: "done",
    errorPrefix: "Error",
    openFullPageTip: "Open Team Radar full page",
    hidePaneTip: "Hide Team Radar side pane",
    showPaneTip: "Show Team Radar side pane",
    sidePaneToggleTip: "Team Radar side pane",
    currentModeLabel: "current mode",
    localeToggleTip: "Switch language (EN / PT)",
    cmdToggle: "Team Radar: Toggle side pane",
    cmdOpen: "Team Radar: Open full page",
    cmdCycle: "Team Radar: Cycle pane mode (Auto / Pinned / Hidden)",
    openTeamRadar: "Open Team Radar",
    sidePaneShowShort: "Show side pane",
    sidePaneHideShort: "Hide side pane",
    radarChipTip: "Team Radar — click for live summary",
  },
  pt: {
    auto: "Auto",
    always: "Fixo",
    hidden: "Oculto",
    runningSection: "Em execução",
    blockedSection: "Bloqueadas",
    teamSection: "Equipe",
    agentsSection: "Agentes",
    fallbacksSection: "Fallbacks",
    fallbacks24hTitle: "Alertas de fallback / troca de modelo (24h)",
    noActive: "Nenhum agente Kanban em execução.",
    noBoardData: "Nenhum dado de board Kanban encontrado.",
    loading: "Carregando Team Radar…",
    updated: "Atualizado",
    refresh: "Atualizar",
    refreshNow: "Atualizar agora",
    showIdle: "Ociosos",
    hideIdle: "Ocultar ociosos",
    showBtn: "Mostrar",
    hideBtn: "Ocultar",
    now: "Agora",
    modelLabel: "Modelo:",
    providerLabel: "Provedor",
    providerSwitched: "Provedor trocado",
    subagents: "Subagentes",
    active: "ativo",
    activePlural: "ativos",
    done: "fim",
    stalled: "TRAVADO",
    highBurn: "ALTO CONSUMO",
    copyId: "Copiar ID",
    copied: "Copiado",
    noBlockReason: "Sem motivo de bloqueio registrado.",
    deadSuffix: " (morto)",
    hbAgo: "atrás",
    totalSessionTokens: "Total consumido na sessão",
    currentContext: "Contexto atual (prompt_tokens)",
    lastSession: "Última sessão",
    activeSession: "Sessão ativa",
    dockModeAria: "Modo do painel lateral Team Radar",
    dockAutoTip: "Abrir painel automaticamente quando houver agentes Kanban rodando ou bloqueados",
    dockAlwaysTip: "Manter painel lateral sempre aberto",
    dockHiddenTip: "Ocultar painel lateral",
    subtitleDefault: "Visão ao vivo de agentes, tarefas, tempo, tokens, contexto e ferramentas",
    sidePaneLabel: "Painel lateral:",
    runningTasks: "Tarefas em execução",
    kpiRunning: "Em execução",
    kpiBlocked: "Bloqueadas",
    kpiReady: "Prontas",
    kpiTodo: "Todo",
    kpiDone: "Concluídas",
    shortRun: "exec",
    shortBlocked: "bloq",
    shortReady: "Prontas",
    shortQueued: "fila",
    shortDone: "done",
    errorPrefix: "Erro",
    openFullPageTip: "Abrir página completa do Team Radar",
    hidePaneTip: "Ocultar painel Team Radar",
    showPaneTip: "Mostrar painel Team Radar",
    sidePaneToggleTip: "painel lateral Team Radar",
    currentModeLabel: "modo atual",
    localeToggleTip: "Alternar idioma (EN / PT)",
    cmdToggle: "Team Radar: Mostrar / Ocultar painel lateral",
    cmdOpen: "Team Radar: Abrir página completa",
    cmdCycle: "Team Radar: Alternar modo do painel (Auto / Fixo / Oculto)",
    openTeamRadar: "Abrir Team Radar",
    sidePaneShowShort: "Mostrar painel",
    sidePaneHideShort: "Ocultar painel",
    radarChipTip: "Team Radar — clique para ver resumo ao vivo",
  },
};

const localeOverrideAtom = atom(null);
const appLocaleTickAtom = atom(0);

function readStoredLocale(ctx) {
  try {
    if (ctx && ctx.storage && typeof ctx.storage.get === "function") {
      const v = ctx.storage.get("locale", null);
      if (v === "en" || v === "pt") return v;
    }
  } catch { /* noop */ }
  return null;
}

function writeStoredLocale(ctx, loc) {
  try {
    if (ctx && ctx.storage && typeof ctx.storage.set === "function") {
      ctx.storage.set("locale", loc);
    }
  } catch { /* noop */ }
}

function activeLocale() {
  const override = localeOverrideAtom.get();
  if (override === "en" || override === "pt") return override;
  try {
    if (_ctx && _ctx.i18n && typeof _ctx.i18n.locale === "string") {
      return _ctx.i18n.locale.toLowerCase().startsWith("pt") ? "pt" : "en";
    }
  } catch { /* noop */ }
  return "en";
}

function togglePluginLocale() {
  const next = activeLocale() === "pt" ? "en" : "pt";
  localeOverrideAtom.set(next);
  writeStoredLocale(_ctx, next);
}

function tr(key) {
  const override = localeOverrideAtom.get();
  if (override === "en" || override === "pt") {
    return (I18N_BUNDLES[override] && I18N_BUNDLES[override][key]) || I18N_BUNDLES.en[key] || key;
  }
  try {
    if (_ctx && _ctx.i18n && typeof _ctx.i18n.t === "function") {
      const out = _ctx.i18n.t(key);
      if (out && out !== key) return out;
    }
  } catch { /* noop */ }
  return I18N_BUNDLES.en[key] || key;
}

function dockModeLabel(mode) {
  return tr(mode);
}

function readStoredDockMode(ctx) {
  try {
    if (ctx && ctx.storage && typeof ctx.storage.get === "function") {
      const v = ctx.storage.get("dockMode", null);
      if (DOCK_MODES.includes(v)) return v;
    }
  } catch { /* noop */ }
  return "hidden";
}

function writeStoredDockMode(ctx, mode) {
  try {
    if (ctx && ctx.storage && typeof ctx.storage.set === "function") {
      ctx.storage.set("dockMode", mode);
    }
  } catch { /* noop */ }
}

const dockModeAtom = atom("auto");
const paneVisibleAtom = atom(false);
const showIdleAtom = atom(false);
const expandedBlockAtom = atom(null);
const copiedIdAtom = atom(null);
const selectedBoardAtom = atom("");
const liveDataAtom = atom(null);
const liveErrorAtom = atom(null);
const boardsAtom = atom([]);

let _ctx = null;
let _paneDisposer = null;
let _pollDisposer = null;
let _pollInFlight = false;
let _seenAlertKeys = new Set();
let _seenBlockedKeys = new Set();
let _seenStallKeys = new Set();
let _seenBurnKeys = new Set();
let _hasInitialSnapshot = false;

function copyTextSafe(text) {
  try {
    if (_ctx && _ctx.os && typeof _ctx.os.writeClipboard === "function") {
      _ctx.os.writeClipboard(String(text));
    } else if (typeof navigator !== "undefined" && navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(String(text)).catch(() => {});
    }
    copiedIdAtom.set(String(text));
    const clearCopied = () => {
      if (copiedIdAtom.get() === String(text)) copiedIdAtom.set(null);
    };
    if (_ctx && typeof _ctx.setTimeout === "function") {
      _ctx.setTimeout(clearCopied, 1500);
    } else {
      setTimeout(clearCopied, 1500);
    }
  } catch { /* noop */ }
}

function petSaySafe(text, tone = "info") {
  try {
    if (_ctx && _ctx.pet && typeof _ctx.pet.say === "function") {
      _ctx.pet.say(String(text).slice(0, 118), { id: "radar-alert", tone, ttlMs: 8000 });
    }
  } catch { /* noop */ }
}

function notifyOsSafe(title, body) {
  try {
    if (_ctx && _ctx.os && typeof _ctx.os.notify === "function") {
      _ctx.os.notify({ title, body, activate: ROUTE_PATH });
    }
  } catch { /* noop */ }
}

function emitTransitionAlerts(res) {
  if (!res || !res.ok) return;
  const alerts = Array.isArray(res.fallback_alerts) ? res.fallback_alerts : [];
  const members = Array.isArray(res.members) ? res.members : [];
  const flows = Array.isArray(res.active_flows) ? res.active_flows : [];
  const currentAlertKeys = new Set();
  const currentBlockedKeys = new Set();
  const currentStallKeys = new Set();
  const currentBurnKeys = new Set();

  for (const sw of alerts) {
    const key = `${sw.profile}:${sw.task_id || ""}:${sw.actual_model || ""}`;
    currentAlertKeys.add(key);
    if (_hasInitialSnapshot && !_seenAlertKeys.has(key)) {
      const msg = `${sw.expected_model || "?"} → ${sw.actual_model || "?"}${sw.actual_provider ? ` (${sw.actual_provider})` : ""}`;
      notifyOsSafe(`Team Radar · Fallback (${sw.profile})`, msg);
      petSaySafe(`Fallback ${sw.profile}: ${sw.actual_model || "?"}`, "wait");
    }
  }

  for (const f of flows) {
    if (f.stalled) {
      const key = `${f.profile}:${f.task_id}`;
      currentStallKeys.add(key);
      if (_hasInitialSnapshot && !_seenStallKeys.has(key)) {
        notifyOsSafe(`Team Radar · ${f.profile} stalled`, `#${f.task_id} (${f.task_title || ""})`);
        petSaySafe(`${f.profile} stalled on #${f.task_id}`, "error");
      }
    }
    if (f.high_burn) {
      const key = `${f.profile}:${f.task_id}`;
      currentBurnKeys.add(key);
      if (_hasInitialSnapshot && !_seenBurnKeys.has(key)) {
        notifyOsSafe(`Team Radar · High token burn (${f.profile})`, `#${f.task_id}: ${fmtTokens(f.total_tokens || 0)} tokens`);
      }
    }
  }

  for (const m of members) {
    if (m.state === "blocked" || ((m.counts && m.counts.blocked) || 0) > 0) {
      const key = `${m.profile}:${(m.counts && m.counts.blocked) || 1}`;
      currentBlockedKeys.add(key);
      if (_hasInitialSnapshot && !_seenBlockedKeys.has(key)) {
        notifyOsSafe(
          `Team Radar · ${m.profile} blocked`,
          `Board ${res.board || "kanban"}: ${(m.counts && m.counts.blocked) || 1} blocked task(s).`
        );
        petSaySafe(`${m.profile} blocked on ${res.board || "kanban"}`, "wait");
      }
    }
  }

  _seenAlertKeys = currentAlertKeys;
  _seenBlockedKeys = currentBlockedKeys;
  _seenStallKeys = currentStallKeys;
  _seenBurnKeys = currentBurnKeys;
  _hasInitialSnapshot = true;
}

function hasActiveKanbanWork(data) {
  if (!data || !data.ok) return false;
  const flows = Array.isArray(data.active_flows) ? data.active_flows : [];
  if (flows.length > 0) return true;
  const counts = (data.summary && data.summary.counts) || {};
  return (counts.running || 0) > 0 || (counts.blocked || 0) > 0;
}

function shouldShowDockedPane(mode, data) {
  if (mode === "always") return true;
  if (mode === "hidden") return false;
  return hasActiveKanbanWork(data);
}

function clearDockedPane() {
  if (_paneDisposer) {
    try { _paneDisposer(); } catch { /* noop */ }
    _paneDisposer = null;
  }
  paneVisibleAtom.set(false);
}

function syncDockedPane() {
  if (!_ctx || !PANES_AREA) return;
  const want = shouldShowDockedPane(dockModeAtom.get(), liveDataAtom.get());
  if (want && !_paneDisposer) {
    try {
      _paneDisposer = _ctx.register({
        id: "pane",
        area: PANES_AREA,
        title: "Team Radar",
        data: {
          placement: "right",
          width: "300px",
          collapsible: true,
        },
        render: () => jsx(RadarDockedPane, { ctx: _ctx }),
      });
      paneVisibleAtom.set(true);
    } catch {
      _paneDisposer = null;
      paneVisibleAtom.set(false);
    }
  } else if (!want && _paneDisposer) {
    clearDockedPane();
  } else {
    paneVisibleAtom.set(Boolean(_paneDisposer));
  }
}

function setDockMode(mode) {
  if (!DOCK_MODES.includes(mode)) return;
  dockModeAtom.set(mode);
  writeStoredDockMode(_ctx, mode);
  syncDockedPane();
}

function toggleDockedPane() {
  if (paneVisibleAtom.get()) {
    setDockMode("hidden");
  } else {
    setDockMode(hasActiveKanbanWork(liveDataAtom.get()) ? "auto" : "always");
  }
}

function cycleDockMode() {
  const cur = dockModeAtom.get();
  const next = DOCK_MODES[(DOCK_MODES.indexOf(cur) + 1) % DOCK_MODES.length];
  setDockMode(next);
}

async function pollLiveOnce(boardOverride) {
  if (!_ctx || _pollInFlight) return;
  _pollInFlight = true;
  try {
    const b = boardOverride !== undefined ? boardOverride : selectedBoardAtom.get();
    const qs = b ? `?board=${encodeURIComponent(b)}` : "";
    const res = await _ctx.rest(`/live${qs}`);
    liveDataAtom.set(res);
    liveErrorAtom.set(null);
    if (!b && res && res.board) {
      selectedBoardAtom.set(res.board);
    }
    emitTransitionAlerts(res);
    syncDockedPane();
  } catch (e) {
    liveErrorAtom.set(e && e.message ? e.message : String(e));
  } finally {
    _pollInFlight = false;
  }
}

async function pollBoardsOnce() {
  if (!_ctx) return;
  try {
    const res = await _ctx.rest("/boards");
    if (res && Array.isArray(res.boards)) {
      boardsAtom.set(res.boards);
    }
  } catch { /* noop */ }
}

function startSharedPolling() {
  stopSharedPolling();
  pollBoardsOnce();
  pollLiveOnce();
  if (_ctx && typeof _ctx.setInterval === "function") {
    const disposer = _ctx.setInterval(() => {
      pollLiveOnce();
    }, 3500);
    _pollDisposer = typeof disposer === "function" ? disposer : null;
  } else {
    const id = setInterval(() => {
      pollLiveOnce();
    }, 3500);
    _pollDisposer = () => clearInterval(id);
  }
}

function stopSharedPolling() {
  if (_pollDisposer) {
    try { _pollDisposer(); } catch { /* noop */ }
    _pollDisposer = null;
  }
}

function fmtDuration(sec) {
  if (sec == null || Number.isNaN(sec)) return "?";
  const s = Math.max(0, Math.floor(sec));
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.floor(s / 60)}m${String(s % 60).padStart(2, "0")}s`;
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return `${h}h${String(m).padStart(2, "0")}m`;
}

function fmtTokens(n) {
  if (n == null || Number.isNaN(n)) return "0";
  const v = Number(n);
  if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(2)}M`;
  if (v >= 1_000) return `${(v / 1_000).toFixed(1)}k`;
  return String(Math.round(v));
}

function fmtCost(usd) {
  if (usd == null || Number.isNaN(usd) || Number(usd) <= 0) return null;
  const v = Number(usd);
  return v < 0.01 ? `$${v.toFixed(4)}` : `$${v.toFixed(2)}`;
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

function TelemetryPills({ src }) {
  if (!src) return null;
  const ctxTok = src.context_tokens;
  const inTok = src.input_tokens || 0;
  const outTok = src.output_tokens || 0;
  const cacheTok = (src.cache_read_tokens || 0) + (src.cache_write_tokens || 0);
  const reasonTok = src.reasoning_tokens || 0;
  const totalTok = src.total_tokens || (inTok + outTok + cacheTok);
  const apiCalls = src.api_call_count || 0;
  const toolCalls = src.tool_call_count || 0;
  const msgs = src.message_count || 0;
  const cost = fmtCost(src.cost_usd);
  const hasTokens = totalTok > 0 || ctxTok != null || inTok > 0 || outTok > 0 || cacheTok > 0;
  const hasCounts = apiCalls > 0 || toolCalls > 0 || msgs > 0;
  if (!hasTokens && !hasCounts && !cost) return null;

  return jsxs("div", {
    className: "flex flex-wrap gap-1.5 text-[11px] font-mono",
    children: [
      totalTok > 0 && jsx("span", {
        className: "px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-200 border border-amber-500/30 font-semibold",
        title: `${tr("totalSessionTokens")}: ${totalTok.toLocaleString()} (in ${inTok.toLocaleString()} + out ${outTok.toLocaleString()} + cache ${cacheTok.toLocaleString()}${reasonTok > 0 ? ` | think ${reasonTok.toLocaleString()}` : ""})`,
        children: `tot ${fmtTokens(totalTok)}`,
      }),
      ctxTok != null && jsx("span", {
        className: "px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-300 border border-sky-500/30",
        title: `${tr("currentContext")}: ${ctxTok.toLocaleString()}`,
        children: `ctx ${fmtTokens(ctxTok)}`,
      }),
      (inTok > 0 || outTok > 0) && jsx("span", {
        className: "px-1.5 py-0.5 rounded bg-white/5 text-(--ui-text-secondary,#d1d5db) border border-white/10",
        title: `Input: ${inTok.toLocaleString()} | Output: ${outTok.toLocaleString()}`,
        children: `in ${fmtTokens(inTok)} · out ${fmtTokens(outTok)}`,
      }),
      cacheTok > 0 && jsx("span", {
        className: "px-1.5 py-0.5 rounded bg-white/5 text-(--ui-text-tertiary,#9ca3af) border border-white/10",
        title: `Cache read/write: ${cacheTok.toLocaleString()}`,
        children: `cache ${fmtTokens(cacheTok)}`,
      }),
      reasonTok > 0 && jsx("span", {
        className: "px-1.5 py-0.5 rounded bg-purple-500/15 text-purple-300 border border-purple-500/30",
        title: `Reasoning tokens: ${reasonTok.toLocaleString()}`,
        children: `think ${fmtTokens(reasonTok)}`,
      }),
      apiCalls > 0 && jsx("span", {
        className: "px-1.5 py-0.5 rounded bg-white/5 text-(--ui-text-tertiary,#9ca3af) border border-white/10",
        children: `${apiCalls} API`,
      }),
      toolCalls > 0 && jsx("span", {
        className: "px-1.5 py-0.5 rounded bg-white/5 text-(--ui-text-tertiary,#9ca3af) border border-white/10",
        children: `${toolCalls} tools`,
      }),
      msgs > 0 && jsx("span", {
        className: "px-1.5 py-0.5 rounded bg-white/5 text-(--ui-text-tertiary,#9ca3af) border border-white/10",
        children: `${msgs} msgs`,
      }),
      cost && jsx("span", {
        className: "px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30",
        children: cost,
      }),
    ],
  });
}

function ActiveFlowCard({ flow }) {
  const mode = flow.model_status || "unknown";
  const tools = flow.recent_tools || [];
  const subagents = flow.subagents || [];
  const expected = flow.model_override || flow.configured_model;
  const actual = flow.actual_model;

  return jsxs("div", {
    className: "rounded-lg border p-3.5 flex flex-col gap-2.5 bg-emerald-500/[0.04]",
    style: { borderColor: "rgba(16,185,129,0.38)" },
    children: [
      jsxs("div", {
        className: "flex items-start justify-between gap-2",
        children: [
          jsxs("div", {
            className: "min-w-0 flex-1",
            children: [
              jsxs("div", {
                className: "flex items-center gap-2 flex-wrap",
                children: [
                  jsx("span", {
                    style: {
                      width: 8,
                      height: 8,
                      borderRadius: "9999px",
                      background: "#10b981",
                      boxShadow: "0 0 0 3px rgba(16,185,129,0.25)",
                      flexShrink: 0,
                    },
                  }),
                  jsx("code", { className: "text-[11px] px-1.5 py-0.5 rounded bg-white/10 font-semibold", children: `#${flow.task_id}` }),
                  jsx("span", { className: "text-xs font-semibold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300", children: flow.profile }),
                  flow.git_branch && jsx("code", { className: "text-[11px] text-(--ui-text-tertiary,#9ca3af)", children: flow.git_branch }),
                ],
              }),
              jsx("div", {
                className: "text-sm font-medium mt-1.5 leading-snug",
                children: flow.task_title || flow.task_id,
              }),
            ],
          }),
          jsxs("div", {
            className: "text-right shrink-0 text-[11px] font-mono flex flex-col items-end gap-0.5",
            children: [
              jsx("span", { className: "text-emerald-300 font-semibold", children: `⏱ ${fmtDuration(flow.elapsed_seconds)}` }),
              flow.heartbeat_age_seconds != null && jsx("span", {
                className: "text-(--ui-text-tertiary,#9ca3af)",
                children: `hb ${fmtDuration(flow.heartbeat_age_seconds)} ${tr("hbAgo")}`,
              }),
              flow.worker_pid && jsx("span", {
                className: flow.pid_alive === false ? "text-red-400" : "text-(--ui-text-tertiary,#9ca3af)",
                children: `pid ${flow.worker_pid}${flow.pid_alive === false ? tr("deadSuffix") : ""}`,
              }),
            ],
          }),
        ],
      }),

      flow.last_activity && jsxs("div", {
        className: "text-xs rounded bg-black/25 border border-white/10 px-2.5 py-1.5 flex items-center gap-2",
        children: [
          jsx("span", { className: "text-[10px] uppercase tracking-wider text-emerald-400 shrink-0", children: tr("now") }),
          jsx("span", { className: "truncate text-(--ui-text-secondary,#e5e7eb)", children: flow.last_activity }),
        ],
      }),

      jsxs("div", {
        className: "text-xs flex flex-wrap items-center gap-1.5",
        children: [
          jsx("span", { className: "text-(--ui-text-tertiary,#9ca3af)", children: tr("modelLabel") }),
          jsx("code", { className: "text-[11px] px-1.5 py-0.5 rounded bg-(--ui-surface-secondary,rgba(255,255,255,0.06))", children: expected || "?" }),
          actual && actual !== expected && jsxs("span", {
            className: "flex items-center gap-1.5",
            children: [
              jsx("span", { children: "→" }),
              jsx("code", { className: "text-[11px] px-1.5 py-0.5 rounded bg-(--ui-surface-secondary,rgba(255,255,255,0.1)) font-semibold", children: actual }),
            ],
          }),
          (flow.actual_provider || flow.configured_provider) && jsx("span", {
            className: "text-[10px] font-mono px-1.5 py-0.5 rounded border border-(--ui-stroke-secondary,rgba(255,255,255,0.12)) text-(--ui-text-secondary,#d1d5db)",
            title: flow.actual_provider && flow.configured_provider && flow.actual_provider !== flow.configured_provider
              ? `${tr("providerSwitched")}: ${flow.configured_provider} → ${flow.actual_provider}`
              : `${tr("providerLabel")}: ${flow.actual_provider || flow.configured_provider}`,
            children: flow.actual_provider && flow.configured_provider && flow.actual_provider !== flow.configured_provider
              ? `${flow.configured_provider} → ${flow.actual_provider}`
              : (flow.actual_provider || flow.configured_provider),
          }),
          jsx("span", {
            className: "text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded-full",
            style: modeBadgeStyle(mode),
            children: mode,
          }),
        ],
      }),

      jsx(TelemetryPills, { src: flow }),

      subagents.length > 0 && jsxs("div", {
        className: "border-t border-(--ui-stroke-secondary,rgba(255,255,255,0.1)) pt-2",
        children: [
          jsx("div", {
            className: "text-[10px] uppercase tracking-wider text-(--ui-text-tertiary,#9ca3af) mb-1",
            children: `${tr("subagents")} (${subagents.filter((s) => s.active).length}/${subagents.length} ${tr("activePlural")})`,
          }),
          subagents.map((s, idx) =>
            jsxs("div", {
              className: "text-xs flex items-center justify-between gap-2 py-0.5",
              children: [
                jsx("span", { className: "truncate", title: s.last_activity || s.session_id, children: s.last_activity || s.session_id }),
                jsx("span", {
                  className: "text-[11px] text-(--ui-text-tertiary,#9ca3af) shrink-0 font-mono",
                  children: `${s.provider ? `${s.provider}/` : ""}${s.model || "?"} · ${s.active ? tr("active") : tr("done")} · ${s.tool_call_count || 0} tools`,
                }),
              ],
            }, s.session_id || idx)
          ),
        ],
      }),

      tools.length > 0 && jsxs("div", {
        className: "border-t border-white/10 pt-2 flex flex-wrap items-center gap-1.5",
        children: [
          jsx("span", { className: "text-[10px] uppercase tracking-wider text-(--ui-text-tertiary,#9ca3af) mr-1", children: "Tools:" }),
          tools.slice(0, 5).map((t, idx) =>
            jsxs("span", {
              className: "text-[11px] font-mono px-1.5 py-0.5 rounded bg-black/25 border border-white/10",
              children: [
                jsx("span", { className: "text-(--ui-text-tertiary,#9ca3af) mr-1", children: fmtTs(t.timestamp || t.ts) }),
                jsx("span", { className: "font-semibold", children: t.name }),
              ],
            }, idx)
          ),
        ],
      }),
    ],
  });
}

function MemberCard({ m, flowsByProfile }) {
  const colors = stateColors(m.state);
  const session = m.latest_session || {};
  const memberFlows = (m.active_flows && m.active_flows.length > 0)
    ? m.active_flows
    : (flowsByProfile[m.profile] || []);
  const actualModel = session.actual_model || (memberFlows[0] && memberFlows[0].actual_model) || null;
  const mode = memberFlows[0]
    ? memberFlows[0].model_status
    : (actualModel && m.configured_model
      ? (actualModel === m.configured_model ? "primary" : "fallback")
      : null);
  const tools = session.recent_tools || [];
  const subagents = session.subagents || [];
  const blocked = m.blocked_tasks || [];
  const mc = m.counts || {};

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
              jsx("span", { className: "font-semibold text-sm truncate", title: m.profile, children: m.profile }),
            ],
          }),
          jsx("span", {
            className: "text-[11px] font-semibold uppercase px-2 py-0.5 rounded-full shrink-0",
            style: { background: colors.badgeBg, color: colors.badgeFg },
            children: m.state,
          }),
        ],
      }),

      jsxs("div", {
        className: "text-[11px] text-(--ui-text-tertiary,#9ca3af) flex flex-wrap gap-2",
        children: [
          jsx("span", { children: `${tr("kpiRunning")}: ${mc.running || 0}` }),
          jsx("span", { children: `${tr("kpiBlocked")}: ${mc.blocked || 0}` }),
          jsx("span", { children: `${tr("kpiReady")}: ${mc.ready || 0}` }),
          jsx("span", { children: `${tr("kpiTodo")}: ${mc.todo || 0}` }),
        ],
      }),

      jsxs("div", {
        className: "text-xs flex flex-wrap items-center gap-1.5",
        children: [
          jsx("span", { className: "text-(--ui-text-tertiary,#9ca3af)", children: tr("modelLabel") }),
          jsx("code", { className: "text-[11px] px-1.5 py-0.5 rounded bg-white/5", children: m.configured_model || "?" }),
          actualModel && actualModel !== m.configured_model && jsxs("span", {
            className: "flex items-center gap-1.5",
            children: [
              jsx("span", { children: "→" }),
              jsx("code", { className: "text-[11px] px-1.5 py-0.5 rounded bg-white/10 font-semibold", children: actualModel }),
            ],
          }),
          mode && jsx("span", {
            className: "text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded-full",
            style: modeBadgeStyle(mode),
            children: mode,
          }),
        ],
      }),

      memberFlows.length > 0 && jsxs("div", {
        className: "flex flex-col gap-1.5",
        children: memberFlows.map((f) =>
          jsxs("div", {
            className: "text-xs rounded border border-emerald-500/25 px-2.5 py-1.5 bg-emerald-500/[0.06]",
            children: [
              jsxs("div", {
                className: "flex items-center gap-1.5 font-medium",
                children: [
                  jsx("code", { className: "text-[11px] opacity-80 shrink-0", children: `#${f.task_id}` }),
                  jsx("span", { className: "truncate", title: f.task_title, children: f.task_title }),
                ],
              }),
              jsxs("div", {
                className: "text-[11px] text-(--ui-text-tertiary,#9ca3af) mt-0.5 flex flex-wrap gap-2 font-mono",
                children: [
                  f.elapsed_seconds != null && jsx("span", { children: `⏱ ${fmtDuration(f.elapsed_seconds)}` }),
                  f.context_tokens != null && jsx("span", { className: "text-sky-300", children: `ctx ${fmtTokens(f.context_tokens)}` }),
                  f.tool_call_count > 0 && jsx("span", { children: `${f.tool_call_count} tools` }),
                  f.heartbeat_age_seconds != null && jsx("span", { children: `hb ${fmtDuration(f.heartbeat_age_seconds)}` }),
                ],
              }),
            ],
          }, f.task_id)
        ),
      }),

      blocked.length > 0 && jsxs("div", {
        className: "flex flex-col gap-1",
        children: [
          jsx("div", {
            className: "text-[10px] uppercase tracking-wider text-amber-400",
            children: `${tr("blockedSection")} (${blocked.length})`,
          }),
          blocked.slice(0, 3).map((bt) =>
            jsxs("div", {
              className: "text-xs rounded border border-amber-500/25 px-2 py-1 bg-amber-500/[0.05]",
              children: [
                jsxs("div", {
                  className: "flex items-center gap-1.5",
                  children: [
                    jsx("code", { className: "text-[11px] text-amber-300 shrink-0", children: `#${bt.id}` }),
                    jsx("span", { className: "truncate", title: bt.title, children: bt.title }),
                  ],
                }),
                (bt.block_kind || bt.last_failure_error) && jsx("div", {
                  className: "text-[11px] text-amber-300/80 truncate mt-0.5",
                  children: bt.block_kind ? `${bt.block_kind}${bt.last_failure_error ? ` · ${bt.last_failure_error}` : ""}` : bt.last_failure_error,
                }),
              ],
            }, bt.id)
          ),
        ],
      }),

      session.session_id && jsxs("div", {
        className: "border-t border-white/10 pt-2 flex flex-col gap-1.5",
        children: [
          jsxs("div", {
            className: "text-[10px] uppercase tracking-wider text-(--ui-text-tertiary,#9ca3af) flex justify-between",
            children: [
              jsx("span", { children: session.ended_at ? tr("lastSession") : tr("activeSession") }),
              session.last_activity_at && jsx("span", { className: "font-mono", children: fmtTs(session.last_activity_at) }),
            ],
          }),
          jsx(TelemetryPills, { src: session }),
          tools.length > 0 && jsx("div", {
            className: "flex flex-wrap gap-1",
            children: tools.slice(0, 4).map((t, idx) =>
              jsxs("span", {
                className: "text-[10px] font-mono px-1.5 py-0.5 rounded bg-black/20 text-(--ui-text-secondary,#d1d5db)",
                children: [
                  jsx("span", { className: "opacity-60 mr-1", children: fmtTs(t.timestamp || t.ts) }),
                  t.name,
                ],
              }, idx)
            ),
          }),
        ],
      }),

      subagents.length > 0 && jsxs("div", {
        className: "border-t border-white/10 pt-2",
        children: [
          jsx("div", {
            className: "text-[10px] uppercase tracking-wider text-(--ui-text-tertiary,#9ca3af) mb-1",
            children: `${tr("subagents")} (${subagents.length})`,
          }),
          subagents.map((s, idx) =>
            jsxs("div", {
              className: "text-xs flex items-center justify-between gap-2 py-0.5",
              children: [
                jsx("span", { className: "truncate", children: s.last_activity || s.session_id }),
                jsx("span", {
                  className: "text-[11px] text-(--ui-text-tertiary,#9ca3af) shrink-0 font-mono",
                  children: `${s.model || "?"} · ${s.active ? tr("active") : tr("done")}`,
                }),
              ],
            }, s.session_id || idx)
          ),
        ],
      }),
    ],
  });
}

const STATE_ORDER = { working: 0, blocked: 1, ready: 2, idle: 3 };

function DockModeSelector({ compact = false }) {
  const dockMode = useValue(dockModeAtom);
  useValue(localeOverrideAtom);
  useValue(appLocaleTickAtom);
  return jsxs("div", {
    className: "inline-flex items-center rounded border border-white/15 bg-black/20 p-0.5",
    role: "group",
    "aria-label": tr("dockModeAria"),
    children: DOCK_MODES.map((m) => {
      const active = dockMode === m;
      return jsx("button", {
        type: "button",
        onClick: () => setDockMode(m),
        title: m === "auto"
          ? tr("dockAutoTip")
          : m === "always"
            ? tr("dockAlwaysTip")
            : tr("dockHiddenTip"),
        className: `${compact ? "px-1.5 py-0.5 text-[10px]" : "px-2 py-1 text-[11px]"} rounded cursor-pointer transition-colors ${active ? "bg-emerald-500/25 text-emerald-300 font-semibold" : "text-(--ui-text-tertiary,#9ca3af) hover:text-(--ui-text-primary,#f3f4f6)"}`,
        children: dockModeLabel(m),
      }, m);
    }),
  });
}

function TeamRadarPage({ ctx }) {
  const boards = useValue(boardsAtom);
  const selectedBoard = useValue(selectedBoardAtom);
  const data = useValue(liveDataAtom);
  useValue(localeOverrideAtom);
  useValue(appLocaleTickAtom);
  const error = useValue(liveErrorAtom);
  const loading = data === null && error === null;

  const fetchData = useCallback((boardOverride) => {
    if (boardOverride !== undefined) {
      selectedBoardAtom.set(boardOverride);
    }
    pollLiveOnce(boardOverride);
  }, []);

  useEffect(() => {
    pollBoardsOnce();
    pollLiveOnce();
  }, [ctx]);

  const summary = (data && data.summary) || {};
  const taskCounts = summary.counts || {};
  const activeFlows = (data && data.active_flows) || [];
  const rawMembers = (data && data.members) || [];
  const members = [...rawMembers].sort((a, b) => (STATE_ORDER[a.state] ?? 9) - (STATE_ORDER[b.state] ?? 9));
  const alerts = (data && data.fallback_alerts) || [];
  const flowsByProfile = {};
  for (const f of activeFlows) {
    if (!flowsByProfile[f.profile]) flowsByProfile[f.profile] = [];
    flowsByProfile[f.profile].push(f);
  }

  return jsxs("div", {
    className: "h-full overflow-y-auto p-5 max-w-6xl mx-auto flex flex-col gap-5",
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
                  ? `Board: ${data.board} · ${data.collected_at ? fmtTs(data.collected_at) : "live"} (poll 3s)`
                  : tr("subtitleDefault"),
              }),
            ],
          }),
          jsxs("div", {
            className: "flex items-center gap-2",
            children: [
              jsxs("div", {
                className: "flex items-center gap-1.5",
                children: [
                  jsx("span", { className: "text-[11px] text-(--ui-text-tertiary,#9ca3af)", children: tr("sidePaneLabel") }),
                  jsx(DockModeSelector, {}),
                ],
              }),
              boards.length > 0 && jsx("select", {
                value: selectedBoard || (data && data.board) || "",
                onChange: (e) => {
                  fetchData(e.target.value);
                },
                className: "text-xs rounded border border-white/15 bg-black/25 px-2.5 py-1.5",
                children: boards.map((b) =>
                  jsx("option", { value: b.slug, children: b.slug }, b.slug)
                ),
              }),
              jsx("button", {
                type: "button",
                onClick: () => togglePluginLocale(),
                title: tr("localeToggleTip"),
                className: "text-xs rounded border border-white/15 px-2 py-1.5 hover:bg-white/5 cursor-pointer font-mono",
                children: activeLocale().toUpperCase(),
              }),
              jsx("button", {
                type: "button",
                onClick: () => fetchData(),
                className: "text-xs rounded border border-white/15 px-2.5 py-1.5 hover:bg-white/5 cursor-pointer",
                children: tr("refresh"),
              }),
            ],
          }),
        ],
      }),

      jsxs("div", {
        className: "flex flex-wrap gap-2 text-xs",
        children: [
          jsx("span", { className: "px-2.5 py-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 text-emerald-300 font-medium", children: `${tr("kpiRunning")}: ${taskCounts.running ?? activeFlows.length}` }),
          jsx("span", { className: "px-2.5 py-1 rounded-full border border-amber-500/30 bg-amber-500/10 text-amber-300", children: `${tr("kpiBlocked")}: ${taskCounts.blocked || 0}` }),
          jsx("span", { className: "px-2.5 py-1 rounded-full border border-sky-500/30 bg-sky-500/10 text-sky-300", children: `${tr("kpiReady")}: ${taskCounts.ready || 0}` }),
          jsx("span", { className: "px-2.5 py-1 rounded-full border border-white/15 bg-white/5 text-(--ui-text-tertiary,#9ca3af)", children: `${tr("kpiTodo")}: ${taskCounts.todo || 0}` }),
          jsx("span", { className: "px-2.5 py-1 rounded-full border border-white/15 bg-white/5 text-(--ui-text-tertiary,#9ca3af)", children: `${tr("kpiDone")}: ${taskCounts.done || 0}` }),
          (summary.fallback_count || alerts.length) > 0 && jsx("span", {
            className: "px-2.5 py-1 rounded-full border border-red-500/40 bg-red-500/15 text-red-300 font-semibold",
            children: `Fallbacks (24h): ${summary.fallback_count || alerts.length}`,
          }),
        ],
      }),

      error && jsx("div", {
        className: "text-xs rounded border border-red-500/40 bg-red-500/10 text-red-300 px-3 py-2",
        children: `Team Radar API error: ${error}`,
      }),

      loading && !data && jsx("div", {
        className: "text-xs text-(--ui-text-tertiary,#9ca3af) py-8 text-center",
        children: tr("loading"),
      }),

      data && !data.ok && jsx("div", {
        className: "text-xs rounded border border-amber-500/40 bg-amber-500/10 text-amber-200 px-3 py-2",
        children: data.error || tr("noBoardData"),
      }),

      activeFlows.length > 0 && jsxs("section", {
        className: "flex flex-col gap-2.5",
        children: [
          jsx("h2", {
            className: "text-xs font-semibold uppercase tracking-wider text-emerald-400",
            children: `${tr("runningTasks")} (${activeFlows.length})`,
          }),
          jsx("div", {
            className: "grid grid-cols-1 lg:grid-cols-2 gap-3",
            children: activeFlows.map((f) => jsx(ActiveFlowCard, { flow: f }, `${f.profile}-${f.task_id}`)),
          }),
        ],
      }),

      members.length > 0 && jsxs("section", {
        className: "flex flex-col gap-2.5",
        children: [
          jsx("h2", {
            className: "text-xs font-semibold uppercase tracking-wider text-(--ui-text-tertiary,#9ca3af)",
            children: `${tr("agentsSection")} (${members.length})`,
          }),
          jsx("div", {
            className: "grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3",
            children: members.map((m) => jsx(MemberCard, { m, flowsByProfile }, m.profile)),
          }),
        ],
      }),

      alerts.length > 0 && jsxs("section", {
        className: "rounded-lg border border-white/10 p-3 bg-white/[0.02]",
        children: [
          jsx("div", {
            className: "text-xs font-semibold mb-2",
            children: tr("fallbacks24hTitle"),
          }),
          alerts.slice(0, 10).map((sw, idx) =>
            jsxs("div", {
              className: "text-xs flex flex-wrap items-center gap-2 py-1 border-t border-white/5 first:border-t-0",
              children: [
                jsx("span", { className: "text-(--ui-text-tertiary,#9ca3af) font-mono", children: fmtTs(sw.when) }),
                sw.live && jsx("span", { className: "text-[10px] font-semibold px-1.5 py-0.5 rounded bg-red-500/20 text-red-300", children: "LIVE" }),
                jsx("strong", { children: sw.profile }),
                sw.task_id && jsx("code", { className: "text-[11px] opacity-75", children: `#${sw.task_id}` }),
                jsx("span", { children: `${sw.expected_model || "?"} → ${sw.actual_model || "?"}` }),
              ],
            }, idx)
          ),
        ],
      }),
    ],
  });
}

function DockedFlowCard({ flow }) {
  const mode = flow.model_status || "unknown";
  const tools = (flow.recent_tools || []).slice(-4);
  const subagents = flow.subagents || [];
  const expected = flow.model_override || flow.configured_model;
  const actual = flow.actual_model;
  const ctxTok = flow.context_tokens;
  const inTok = flow.input_tokens || 0;
  const outTok = flow.output_tokens || 0;
  const cacheTok = (flow.cache_read_tokens || 0) + (flow.cache_write_tokens || 0);
  const reasonTok = flow.reasoning_tokens || 0;
  const totalTok = flow.total_tokens || (inTok + outTok + cacheTok);
  const apiCalls = flow.api_call_count || 0;
  const toolCalls = flow.tool_call_count || 0;
  const cost = fmtCost(flow.cost_usd);
  const hasTelemetry = totalTok > 0 || ctxTok != null || inTok > 0 || outTok > 0 || cacheTok > 0 || reasonTok > 0 || apiCalls > 0 || toolCalls > 0 || cost;

  return jsxs("div", {
    className: "rounded-md border p-2.5 flex flex-col gap-1.5 bg-emerald-500/[0.05]",
    style: { borderColor: "rgba(16,185,129,0.35)" },
    children: [
      jsxs("div", {
        className: "flex items-center justify-between gap-1.5",
        children: [
          jsxs("div", {
            className: "flex items-center gap-1.5 min-w-0",
            children: [
              jsx("span", {
                style: {
                  width: 7,
                  height: 7,
                  borderRadius: "9999px",
                  background: "#10b981",
                  boxShadow: "0 0 0 2px rgba(16,185,129,0.25)",
                  flexShrink: 0,
                },
              }),
              jsx("span", {
                className: "text-[11px] font-semibold px-1.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 truncate",
                children: flow.profile,
              }),
              jsx("code", {
                className: "text-[10px] text-(--ui-text-tertiary,#9ca3af) shrink-0",
                children: `#${flow.task_id}`,
              }),
            ],
          }),
          jsx("span", {
            className: "text-[10px] font-mono text-emerald-300 shrink-0",
            children: fmtDuration(flow.elapsed_seconds),
          }),
        ],
      }),

      jsx("div", {
        className: "text-xs font-medium leading-snug break-words",
        children: flow.task_title || flow.task_id,
      }),

      flow.last_activity && jsxs("div", {
        className: "text-[11px] rounded bg-black/25 border border-white/10 px-2 py-1 flex items-center gap-1.5 min-w-0",
        children: [
          jsx("span", { className: "text-[9px] uppercase tracking-wider text-emerald-400 shrink-0", children: tr("now") }),
          jsx("span", { className: "truncate text-(--ui-text-secondary,#e5e7eb)", title: flow.last_activity, children: flow.last_activity }),
        ],
      }),

      jsxs("div", {
        className: "flex flex-wrap items-center gap-1 text-[10px]",
        children: [
          jsx("code", {
            className: "px-1.5 py-0.5 rounded bg-(--ui-surface-secondary,rgba(255,255,255,0.06)) truncate max-w-[175px]",
            title: actual && actual !== expected ? `${expected || "?"} → ${actual}` : (actual || expected || "?"),
            children: actual && actual !== expected ? `${expected || "?"} → ${actual}` : (actual || expected || "?"),
          }),
          (flow.actual_provider || flow.configured_provider) && jsx("span", {
            className: "px-1.5 py-0.5 rounded border border-(--ui-stroke-secondary,rgba(255,255,255,0.12)) font-mono text-[9px] text-(--ui-text-secondary,#d1d5db) truncate max-w-[150px]",
            title: flow.actual_provider && flow.configured_provider && flow.actual_provider !== flow.configured_provider
              ? `${tr("providerSwitched")}: ${flow.configured_provider} → ${flow.actual_provider}`
              : `${tr("providerLabel")}: ${flow.actual_provider || flow.configured_provider}`,
            children: flow.actual_provider && flow.configured_provider && flow.actual_provider !== flow.configured_provider
              ? `${flow.configured_provider} → ${flow.actual_provider}`
              : (flow.actual_provider || flow.configured_provider),
          }),
          jsx("span", {
            className: "text-[9px] font-semibold uppercase px-1.5 py-0.5 rounded-full",
            style: modeBadgeStyle(mode),
            children: mode,
          }),
          flow.stalled && jsx("span", {
            className: "text-[9px] font-semibold uppercase px-1.5 py-0.5 rounded-full bg-red-500/20 text-red-300 border border-red-500/40",
            title: flow.pid_alive === false ? "Worker PID dead" : `Heartbeat ${fmtDuration(flow.heartbeat_age_seconds)}`,
            children: tr("stalled"),
          }),
          flow.high_burn && jsx("span", {
            className: "text-[9px] font-semibold uppercase px-1.5 py-0.5 rounded-full bg-amber-500/20 text-amber-200 border border-amber-500/40",
            title: `Total: ${(flow.total_tokens || 0).toLocaleString()} | Context: ${(flow.context_tokens || 0).toLocaleString()}`,
            children: tr("highBurn"),
          }),
        ],
      }),

      hasTelemetry && jsxs("div", {
        className: "flex flex-wrap gap-1 text-[10px] font-mono text-(--ui-text-tertiary,#9ca3af)",
        children: [
          totalTok > 0 && jsx("span", {
            className: "px-1 py-0.5 rounded bg-amber-500/15 text-amber-200 font-semibold",
            title: `${tr("totalSessionTokens")}: ${totalTok.toLocaleString()} (in ${inTok.toLocaleString()} + out ${outTok.toLocaleString()} + cache ${cacheTok.toLocaleString()}${reasonTok > 0 ? ` | think ${reasonTok.toLocaleString()}` : ""})`,
            children: `tot ${fmtTokens(totalTok)}`,
          }),
          ctxTok != null && jsx("span", {
            className: "px-1 py-0.5 rounded bg-sky-500/15 text-sky-300",
            title: `${tr("currentContext")}: ${ctxTok.toLocaleString()}`,
            children: `ctx ${fmtTokens(ctxTok)}`,
          }),
          (inTok > 0 || outTok > 0) && jsx("span", {
            className: "px-1 py-0.5 rounded bg-white/5 text-(--ui-text-secondary,#d1d5db)",
            title: `Input: ${inTok.toLocaleString()} | Output: ${outTok.toLocaleString()}`,
            children: `in ${fmtTokens(inTok)} · out ${fmtTokens(outTok)}`,
          }),
          cacheTok > 0 && jsx("span", {
            className: "px-1 py-0.5 rounded bg-white/5",
            title: `Cache read/write: ${cacheTok.toLocaleString()}`,
            children: `cache ${fmtTokens(cacheTok)}`,
          }),
          reasonTok > 0 && jsx("span", {
            className: "px-1 py-0.5 rounded bg-purple-500/15 text-purple-300",
            title: `Reasoning tokens: ${reasonTok.toLocaleString()}`,
            children: `think ${fmtTokens(reasonTok)}`,
          }),
          apiCalls > 0 && jsx("span", { className: "px-1 py-0.5 rounded bg-white/5", children: `${apiCalls} API` }),
          toolCalls > 0 && jsx("span", { className: "px-1 py-0.5 rounded bg-white/5", children: `${toolCalls} tools` }),
          cost && jsx("span", { className: "px-1 py-0.5 rounded bg-emerald-500/15 text-emerald-300", children: cost }),
        ],
      }),

      subagents.length > 0 && jsxs("div", {
        className: "text-[10px] text-(--ui-text-tertiary,#9ca3af) border-t border-(--ui-stroke-secondary,rgba(255,255,255,0.1)) pt-1.5 flex flex-col gap-1",
        children: [
          jsx("div", {
            className: "text-[9px] font-semibold uppercase tracking-wider",
            children: `${tr("subagents")} (${subagents.filter((s) => s.active).length}/${subagents.length} ${tr("activePlural")})`,
          }),
          subagents.slice(0, 4).map((s, idx) =>
            jsxs("div", {
              className: "flex items-center justify-between gap-1.5 text-[10px] rounded bg-(--ui-surface-secondary,rgba(255,255,255,0.04)) px-1.5 py-0.5",
              children: [
                jsx("span", {
                  className: "font-mono truncate text-(--ui-text-secondary,#d1d5db)",
                  title: `${s.provider ? `${s.provider}/` : ""}${s.model || "?"}${s.last_activity ? ` — ${s.last_activity}` : ""}`,
                  children: `${s.provider ? `${s.provider}/` : ""}${s.model || "?"}`,
                }),
                jsx("span", {
                  className: `shrink-0 font-mono text-[9px] ${s.active ? "text-emerald-300" : "text-(--ui-text-tertiary,#9ca3af)"}`,
                  children: `${s.active ? tr("active") : tr("done")} · ${s.tool_call_count || 0}t`,
                }),
              ],
            }, s.session_id || idx)
          ),
        ],
      }),

      tools.length > 0 && jsxs("div", {
        className: "flex flex-wrap items-center gap-1 pt-0.5",
        children: tools.map((t, idx) =>
          jsx("span", {
            className: "text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/5 border border-white/10 text-(--ui-text-secondary,#d1d5db)",
            children: typeof t === "string" ? t : (t.name || t.tool || "?"),
          }, idx)
        ),
      }),
    ],
  });
}

function RadarDockedPane() {
  const boards = useValue(boardsAtom);
  const selectedBoard = useValue(selectedBoardAtom);
  const data = useValue(liveDataAtom);
  const error = useValue(liveErrorAtom);
  const showIdle = useValue(showIdleAtom);
  const expandedBlockId = useValue(expandedBlockAtom);
  const copiedId = useValue(copiedIdAtom);
  useValue(localeOverrideAtom);
  useValue(appLocaleTickAtom);

  const summary = (data && data.summary) || {};
  const taskCounts = summary.counts || {};
  const activeFlows = (data && data.active_flows) || [];
  const rawMembers = (data && data.members) || [];
  const members = [...rawMembers].sort((a, b) => (STATE_ORDER[a.state] ?? 9) - (STATE_ORDER[b.state] ?? 9));
  const blockedList = members.flatMap((m) => (m.blocked_tasks || []).map((bt) => ({ ...bt, profile: m.profile })));
  const alerts = (data && data.fallback_alerts) || [];
  const running = taskCounts.running ?? activeFlows.length;
  const blocked = taskCounts.blocked || 0;
  const queued = (taskCounts.ready || 0) + (taskCounts.todo || 0);
  const dotColor = running > 0 ? "#10b981" : blocked > 0 ? "#f59e0b" : "#6b7280";

  return jsxs("div", {
    className: "h-full overflow-y-auto p-3 flex flex-col gap-3 text-(--ui-text-primary,#f3f4f6)",
    children: [
      jsxs("div", {
        className: "flex items-center justify-between gap-2",
        children: [
          jsxs("div", {
            className: "flex items-center gap-1.5 min-w-0",
            children: [
              jsx("span", {
                style: {
                  width: 8,
                  height: 8,
                  borderRadius: "9999px",
                  background: dotColor,
                  flexShrink: 0,
                },
              }),
              jsx("span", { className: "text-xs font-semibold truncate", children: "Team Radar" }),
              data && data.board && boards.length <= 1 && jsx("code", {
                className: "text-[10px] px-1.5 py-0.5 rounded bg-white/10 text-(--ui-text-tertiary,#9ca3af) truncate",
                children: data.board,
              }),
            ],
          }),
          jsxs("div", {
            className: "flex items-center gap-1 shrink-0",
            children: [
              jsx("button", {
                type: "button",
                onClick: () => pollLiveOnce(),
                title: tr("refreshNow"),
                className: "text-[11px] px-1.5 py-0.5 rounded border border-white/15 hover:bg-white/10 cursor-pointer",
                children: "↻",
              }),
              jsx("button", {
                type: "button",
                onClick: () => host.navigate(ROUTE_PATH),
                title: tr("openFullPageTip"),
                className: "text-[11px] px-1.5 py-0.5 rounded border border-(--ui-stroke-secondary,rgba(255,255,255,0.15)) hover:bg-white/10 cursor-pointer",
                children: "↗",
              }),
              jsx("button", {
                type: "button",
                onClick: () => setDockMode("hidden"),
                title: tr("hidePaneTip"),
                className: "text-[11px] px-1.5 py-0.5 rounded border border-(--ui-stroke-secondary,rgba(255,255,255,0.15)) hover:bg-white/10 cursor-pointer",
                children: "×",
              }),
            ],
          }),
        ],
      }),

      jsxs("div", {
        className: "flex items-center justify-between gap-1.5 flex-wrap",
        children: [
          jsx(DockModeSelector, { compact: true }),
          boards.length > 1 && jsx("select", {
            value: selectedBoard || (data && data.board) || "",
            onChange: (e) => {
              selectedBoardAtom.set(e.target.value);
              pollLiveOnce(e.target.value);
            },
            className: "text-[10px] rounded border border-white/15 bg-black/25 px-1.5 py-0.5 max-w-[120px]",
            children: boards.map((b) =>
              jsx("option", { value: b.slug, children: b.slug }, b.slug)
            ),
          }),
        ],
      }),

      jsxs("div", {
        className: "flex flex-wrap gap-1 text-[10px]",
        children: [
          jsx("span", {
            className: "px-1.5 py-0.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 text-emerald-300 font-medium",
            children: `${running} ${tr("shortRun")}`,
          }),
          blocked > 0 && jsx("span", {
            className: "px-1.5 py-0.5 rounded-full border border-amber-500/35 bg-amber-500/15 text-amber-300 font-medium",
            children: `${blocked} ${tr("shortBlocked")}`,
          }),
          jsx("span", {
            className: "px-1.5 py-0.5 rounded-full border border-sky-500/30 bg-sky-500/10 text-sky-300",
            children: `${queued} ${tr("shortQueued")}`,
          }),
          jsx("span", {
            className: "px-1.5 py-0.5 rounded-full border border-white/15 bg-white/5 text-(--ui-text-tertiary,#9ca3af)",
            children: `${taskCounts.done || 0} ${tr("shortDone")}`,
          }),
          (summary.fallback_count || alerts.length) > 0 && jsx("span", {
            className: "px-1.5 py-0.5 rounded-full border border-red-500/40 bg-red-500/15 text-red-300 font-semibold",
            children: `!${summary.fallback_count || alerts.length} fb`,
          }),
        ],
      }),

      error && jsx("div", {
        className: "text-[11px] rounded border border-red-500/40 bg-red-500/10 text-red-300 px-2 py-1.5",
        children: `${tr("errorPrefix")}: ${error}`,
      }),

      activeFlows.length > 0
        ? jsxs("section", {
          className: "flex flex-col gap-2",
          children: [
            jsx("div", {
              className: "text-[10px] font-semibold uppercase tracking-wider text-emerald-400",
              children: `${tr("runningSection")} (${activeFlows.length})`,
            }),
            activeFlows.map((f) => jsx(DockedFlowCard, { flow: f }, `${f.profile}-${f.task_id}`)),
          ],
        })
        : jsx("div", {
          className: "text-[11px] text-(--ui-text-tertiary,#9ca3af) rounded border border-(--ui-stroke-secondary,rgba(255,255,255,0.1)) bg-(--ui-surface-secondary,rgba(255,255,255,0.02)) px-2.5 py-3 text-center",
          children: data ? tr("noActive") : tr("loading"),
        }),

      blockedList.length > 0 && jsxs("section", {
        className: "flex flex-col gap-1.5",
        children: [
          jsx("div", {
            className: "text-[10px] font-semibold uppercase tracking-wider text-amber-300",
            children: `${tr("blockedSection")} (${blockedList.length})`,
          }),
          blockedList.slice(0, 5).map((bt) => {
            const isOpen = expandedBlockId === bt.id;
            return jsxs("div", {
              className: "rounded border border-amber-500/35 bg-amber-500/[0.06] p-2 flex flex-col gap-1.5",
              children: [
                jsxs("button", {
                  type: "button",
                  onClick: () => expandedBlockAtom.set(isOpen ? null : bt.id),
                  className: "w-full text-left flex items-start justify-between gap-1.5 cursor-pointer",
                  children: [
                    jsxs("div", {
                      className: "min-w-0 flex-1",
                      children: [
                        jsxs("div", {
                          className: "flex items-center gap-1 text-[10px]",
                          children: [
                            jsx("span", { className: "font-semibold text-amber-300", children: bt.profile }),
                            jsx("code", { className: "text-(--ui-text-tertiary,#9ca3af)", children: `#${bt.id}` }),
                            bt.block_kind && jsx("span", { className: "px-1 rounded bg-amber-500/20 text-amber-200 text-[9px] uppercase", children: bt.block_kind }),
                          ],
                        }),
                        jsx("div", { className: "text-[11px] font-medium leading-snug mt-0.5 break-words", children: bt.title || bt.id }),
                      ],
                    }),
                    jsx("span", { className: "text-[10px] text-amber-300 shrink-0", children: isOpen ? "▾" : "▸" }),
                  ],
                }),
                isOpen && jsxs("div", {
                  className: "border-t border-amber-500/25 pt-1.5 flex flex-col gap-1.5 text-[10px]",
                  children: [
                    jsx("div", {
                      className: "text-(--ui-text-secondary,#e5e7eb) leading-relaxed break-words",
                      children: bt.block_reason || tr("noBlockReason"),
                    }),
                    jsx("div", {
                      className: "flex justify-end",
                      children: jsx("button", {
                        type: "button",
                        onClick: () => copyTextSafe(bt.id),
                        className: "px-1.5 py-0.5 rounded border border-amber-500/35 text-amber-200 hover:bg-amber-500/15 cursor-pointer font-mono text-[10px]",
                        children: copiedId === bt.id ? `✓ ${tr("copied")}` : `${tr("copyId")} #${bt.id}`,
                      }),
                    }),
                  ],
                }),
              ],
            }, bt.id);
          }),
        ],
      }),

      members.length > 0 && (() => {
        const activeMembers = members.filter((m) => {
          const c = m.counts || {};
          return m.state !== "idle" || (c.ready || 0) > 0 || (c.todo || 0) > 0 || (c.blocked || 0) > 0;
        });
        const idleMembers = members.filter((m) => !activeMembers.includes(m));
        const visibleMembers = showIdle ? members : (activeMembers.length > 0 ? activeMembers : members);
        const renderRow = (m) => {
          const c = stateColors(m.state);
          const counts = m.counts || {};
          const waiting = (counts.ready || 0) + (counts.todo || 0);
          return jsxs("div", {
            className: "rounded border px-2 py-1.5 flex items-center justify-between gap-2 bg-(--ui-surface-secondary,rgba(255,255,255,0.02))",
            style: { borderColor: c.border },
            children: [
              jsxs("div", {
                className: "flex items-center gap-1.5 min-w-0",
                children: [
                  jsx("span", {
                    style: { width: 6, height: 6, borderRadius: "9999px", background: c.dot, flexShrink: 0 },
                  }),
                  jsx("span", { className: "text-[11px] font-medium truncate", title: m.profile, children: m.profile }),
                ],
              }),
              jsxs("div", {
                className: "flex items-center gap-1 shrink-0 text-[10px] font-mono",
                children: [
                  waiting > 0 && jsx("span", {
                    className: "text-sky-300",
                    children: `${waiting} ${tr("shortQueued")}`,
                  }),
                  (counts.blocked || 0) > 0 && jsx("span", {
                    className: "text-amber-300",
                    children: `${counts.blocked} ${tr("shortBlocked")}`,
                  }),
                  jsx("span", {
                    className: "px-1.5 py-0.5 rounded-full text-[9px] uppercase font-semibold",
                    style: { background: c.badgeBg, color: c.badgeFg },
                    children: m.state,
                  }),
                ],
              }),
            ],
          }, m.profile);
        };
        return jsxs("section", {
          className: "flex flex-col gap-1.5",
          children: [
            jsxs("div", {
              className: "flex items-center justify-between gap-2",
              children: [
                jsx("div", {
                  className: "text-[10px] font-semibold uppercase tracking-wider text-(--ui-text-tertiary,#9ca3af)",
                  children: `${tr("teamSection")} (${members.length})`,
                }),
                activeMembers.length > 0 && idleMembers.length > 0 && jsx("button", {
                  type: "button",
                  onClick: () => showIdleAtom.set(!showIdle),
                  className: "text-[10px] text-(--ui-text-tertiary,#9ca3af) hover:text-(--ui-text-primary,#f3f4f6) cursor-pointer",
                  children: showIdle ? `▾ ${tr("hideIdle")} (${idleMembers.length})` : `▸ ${tr("showIdle")} (${idleMembers.length})`,
                }),
              ],
            }),
            visibleMembers.map(renderRow),
          ],
        });
      })(),

      alerts.length > 0 && jsxs("section", {
        className: "rounded border border-red-500/30 bg-red-500/[0.06] p-2 flex flex-col gap-1",
        children: [
          jsx("div", {
            className: "text-[10px] font-semibold uppercase tracking-wider text-red-300",
            children: `Fallbacks (${alerts.length})`,
          }),
          alerts.slice(0, 4).map((sw, idx) =>
            jsxs("div", {
              className: "text-[10px] flex items-center justify-between gap-1.5 truncate",
              children: [
                jsx("span", { className: "font-semibold truncate", children: sw.profile }),
                jsx("span", { className: "text-(--ui-text-tertiary,#9ca3af) font-mono truncate", children: `${sw.expected_model || "?"} → ${sw.actual_model || "?"}` }),
              ],
            }, idx)
          ),
        ],
      }),

      data && data.collected_at && jsx("div", {
        className: "text-[10px] font-mono text-(--ui-text-tertiary,#9ca3af) text-right mt-auto pt-1",
        children: `${tr("updated")} ${fmtTs(data.collected_at)}`,
      }),
    ],
  });
}

function RadarTitlebarToggle() {
  const visible = useValue(paneVisibleAtom);
  const data = useValue(liveDataAtom);
  useValue(localeOverrideAtom);
  useValue(appLocaleTickAtom);
  const summary = (data && data.summary) || {};
  const running = summary.counts ? (summary.counts.running || 0) : (summary.active_workers || 0);
  const blocked = summary.counts ? (summary.counts.blocked || 0) : 0;
  const dotColor = running > 0 ? "#10b981" : blocked > 0 ? "#f59e0b" : null;

  return jsxs("button", {
    type: "button",
    onClick: () => toggleDockedPane(),
    title: visible
      ? tr("hidePaneTip")
      : tr("showPaneTip"),
    "aria-pressed": visible,
    className: `inline-flex items-center gap-1 h-6 px-1.5 rounded text-[11px] cursor-pointer transition-colors ${visible ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/35" : "text-(--ui-text-tertiary,#9ca3af) hover:text-(--ui-text-primary,#f3f4f6) hover:bg-white/10 border border-transparent"}`,
    children: [
      dotColor && jsx("span", {
        style: { width: 6, height: 6, borderRadius: "9999px", background: dotColor, display: "inline-block" },
      }),
      jsx("span", { children: "◫ Radar" }),
    ],
  });
}

function RadarPopoverCard({ close }) {
  const boards = useValue(boardsAtom);
  const selectedBoard = useValue(selectedBoardAtom);
  const data = useValue(liveDataAtom);
  const error = useValue(liveErrorAtom);
  const visible = useValue(paneVisibleAtom);
  const expandedBlockId = useValue(expandedBlockAtom);
  const copiedId = useValue(copiedIdAtom);
  useValue(localeOverrideAtom);
  useValue(appLocaleTickAtom);

  const summary = (data && data.summary) || {};
  const taskCounts = summary.counts || {};
  const activeFlows = (data && data.active_flows) || [];
  const rawMembers = (data && data.members) || [];
  const members = [...rawMembers].sort((a, b) => (STATE_ORDER[a.state] ?? 9) - (STATE_ORDER[b.state] ?? 9));
  const blockedList = members.flatMap((m) => (m.blocked_tasks || []).map((bt) => ({ ...bt, profile: m.profile })));
  const alerts = (data && data.fallback_alerts) || [];
  const running = taskCounts.running ?? activeFlows.length;
  const blocked = taskCounts.blocked || 0;
  const queued = (taskCounts.ready || 0) + (taskCounts.todo || 0);
  const dotColor = running > 0 ? "#10b981" : blocked > 0 ? "#f59e0b" : "#6b7280";

  return jsxs("div", {
    "data-chip-card-body": "team-radar",
    style: { display: "flex", flexDirection: "column", maxHeight: "min(70vh, 480px)" },
    className: "text-(--ui-text-primary,#f3f4f6)",
    children: [
      jsxs("div", {
        style: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, padding: "9px 12px 6px", minWidth: 0 },
        children: [
          jsxs("div", {
            className: "flex items-center gap-1.5 min-w-0",
            children: [
              jsx("span", {
                style: { width: 7, height: 7, borderRadius: "9999px", background: dotColor, flexShrink: 0 },
              }),
              jsx("span", {
                style: { fontSize: "0.625rem", fontWeight: 650, letterSpacing: "0.06em", textTransform: "uppercase", color: "var(--ui-text-tertiary)" },
                children: "Team Radar",
              }),
              data && data.board && boards.length <= 1 && jsx("code", {
                className: "text-[10px] px-1.5 py-0.5 rounded bg-white/10 text-(--ui-text-tertiary,#9ca3af) truncate",
                children: data.board,
              }),
            ],
          }),
          jsxs("div", {
            className: "flex items-center gap-1 shrink-0",
            children: [
              boards.length > 1 && jsx("select", {
                value: selectedBoard || (data && data.board) || "",
                onChange: (e) => {
                  selectedBoardAtom.set(e.target.value);
                  pollLiveOnce(e.target.value);
                },
                className: "text-[10px] rounded border border-white/15 bg-black/25 px-1.5 py-0.5 max-w-[110px]",
                children: boards.map((b) =>
                  jsx("option", { value: b.slug, children: b.slug }, b.slug)
                ),
              }),
              jsx("button", {
                type: "button",
                onClick: () => pollLiveOnce(),
                title: tr("refreshNow"),
                className: "text-[11px] px-1.5 py-0.5 rounded border border-white/15 hover:bg-white/10 cursor-pointer",
                children: "↻",
              }),
            ],
          }),
        ],
      }),

      jsxs("div", {
        style: { padding: "0 12px 8px" },
        className: "flex flex-wrap gap-1 text-[10px]",
        children: [
          jsx("span", {
            className: "px-1.5 py-0.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 text-emerald-300 font-medium",
            children: `${running} ${tr("shortRun")}`,
          }),
          blocked > 0 && jsx("span", {
            className: "px-1.5 py-0.5 rounded-full border border-amber-500/35 bg-amber-500/15 text-amber-300 font-medium",
            children: `${blocked} ${tr("shortBlocked")}`,
          }),
          jsx("span", {
            className: "px-1.5 py-0.5 rounded-full border border-sky-500/30 bg-sky-500/10 text-sky-300",
            children: `${queued} ${tr("shortQueued")}`,
          }),
          jsx("span", {
            className: "px-1.5 py-0.5 rounded-full border border-white/15 bg-white/5 text-(--ui-text-tertiary,#9ca3af)",
            children: `${taskCounts.done || 0} ${tr("shortDone")}`,
          }),
          (summary.fallback_count || alerts.length) > 0 && jsx("span", {
            className: "px-1.5 py-0.5 rounded-full border border-red-500/40 bg-red-500/15 text-red-300 font-semibold",
            children: `!${summary.fallback_count || alerts.length} fb`,
          }),
        ],
      }),

      jsxs("div", {
        style: { display: "flex", flexDirection: "column", gap: 8, padding: "2px 12px 10px", overflowY: "auto", minHeight: 0 },
        children: [
          error && jsx("div", {
            className: "text-[11px] rounded border border-red-500/40 bg-red-500/10 text-red-300 px-2 py-1.5",
            children: `${tr("errorPrefix")}: ${error}`,
          }),

          activeFlows.length > 0
            ? jsxs("section", {
              className: "flex flex-col gap-1.5",
              children: [
                jsx("div", {
                  className: "text-[10px] font-semibold uppercase tracking-wider text-emerald-400",
                  children: `${tr("runningSection")} (${activeFlows.length})`,
                }),
                activeFlows.map((f) => jsx(DockedFlowCard, { flow: f }, `${f.profile}-${f.task_id}`)),
              ],
            })
            : blockedList.length === 0 && jsx("div", {
              className: "text-[11px] text-(--ui-text-tertiary,#9ca3af) rounded border border-(--ui-stroke-secondary,rgba(255,255,255,0.1)) bg-(--ui-surface-secondary,rgba(255,255,255,0.02)) px-2.5 py-3 text-center",
              children: data ? tr("noActive") : tr("loading"),
            }),

          blockedList.length > 0 && jsxs("section", {
            className: "flex flex-col gap-1.5",
            children: [
              jsx("div", {
                className: "text-[10px] font-semibold uppercase tracking-wider text-amber-300",
                children: `${tr("blockedSection")} (${blockedList.length})`,
              }),
              blockedList.slice(0, 5).map((bt) => {
                const isOpen = expandedBlockId === bt.id;
                return jsxs("div", {
                  className: "rounded border border-amber-500/35 bg-amber-500/[0.06] p-2 flex flex-col gap-1.5",
                  children: [
                    jsxs("button", {
                      type: "button",
                      onClick: () => expandedBlockAtom.set(isOpen ? null : bt.id),
                      className: "w-full text-left flex items-start justify-between gap-1.5 cursor-pointer",
                      children: [
                        jsxs("div", {
                          className: "min-w-0 flex-1",
                          children: [
                            jsxs("div", {
                              className: "flex items-center gap-1 text-[10px]",
                              children: [
                                jsx("span", { className: "font-semibold text-amber-300", children: bt.profile }),
                                jsx("code", { className: "text-(--ui-text-tertiary,#9ca3af)", children: `#${bt.id}` }),
                                bt.block_kind && jsx("span", { className: "px-1 rounded bg-amber-500/20 text-amber-200 text-[9px] uppercase", children: bt.block_kind }),
                              ],
                            }),
                            jsx("div", { className: "text-[11px] font-medium leading-snug mt-0.5 break-words", children: bt.title || bt.id }),
                          ],
                        }),
                        jsx("span", { className: "text-[10px] text-amber-300 shrink-0", children: isOpen ? "▾" : "▸" }),
                      ],
                    }),
                    isOpen && jsxs("div", {
                      className: "border-t border-amber-500/25 pt-1.5 flex flex-col gap-1.5 text-[10px]",
                      children: [
                        jsx("div", {
                          className: "text-(--ui-text-secondary,#e5e7eb) leading-relaxed break-words",
                          children: bt.block_reason || tr("noBlockReason"),
                        }),
                        jsx("div", {
                          className: "flex justify-end",
                          children: jsx("button", {
                            type: "button",
                            onClick: () => copyTextSafe(bt.id),
                            className: "px-1.5 py-0.5 rounded border border-amber-500/35 text-amber-200 hover:bg-amber-500/15 cursor-pointer font-mono text-[10px]",
                            children: copiedId === bt.id ? `✓ ${tr("copied")}` : `${tr("copyId")} #${bt.id}`,
                          }),
                        }),
                      ],
                    }),
                  ],
                }, bt.id);
              }),
            ],
          }),

          alerts.length > 0 && jsxs("section", {
            className: "rounded border border-red-500/30 bg-red-500/[0.06] p-2 flex flex-col gap-1",
            children: [
              jsx("div", {
                className: "text-[10px] font-semibold uppercase tracking-wider text-red-300",
                children: `${tr("fallbacksSection")} (${alerts.length})`,
              }),
              alerts.slice(0, 3).map((sw, idx) =>
                jsxs("div", {
                  className: "text-[10px] flex items-center justify-between gap-1.5 truncate",
                  children: [
                    jsx("span", { className: "font-semibold truncate", children: sw.profile }),
                    jsx("span", { className: "text-(--ui-text-tertiary,#9ca3af) font-mono truncate", children: `${sw.expected_model || "?"} → ${sw.actual_model || "?"}` }),
                  ],
                }, idx)
              ),
            ],
          }),

          data && data.collected_at && jsx("div", {
            className: "text-[10px] font-mono text-(--ui-text-tertiary,#9ca3af) text-right",
            children: `${tr("updated")} ${fmtTs(data.collected_at)}`,
          }),
        ],
      }),

      jsxs("div", {
        style: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, borderTop: "1px solid var(--ui-stroke-tertiary, rgba(255,255,255,0.1))", padding: "4px 6px" },
        children: [
          jsx("button", {
            type: "button",
            onClick: () => {
              toggleDockedPane();
              close();
            },
            className: "cursor-pointer rounded hover:bg-(--chrome-action-hover,rgba(255,255,255,0.08)) transition-colors",
            style: { border: 0, background: "transparent", padding: "3px 8px", fontSize: "0.6875rem", color: "var(--ui-text-secondary, #d1d5db)" },
            children: visible ? `◫ ${tr("sidePaneHideShort")}` : `◫ ${tr("sidePaneShowShort")}`,
          }),
          jsx("button", {
            type: "button",
            "data-card-link": "team-radar",
            onClick: () => {
              close();
              host.navigate(ROUTE_PATH);
            },
            className: "cursor-pointer rounded hover:bg-(--chrome-action-hover,rgba(255,255,255,0.08)) transition-colors",
            style: { border: 0, background: "transparent", padding: "3px 8px", fontSize: "0.6875rem", fontWeight: 600, color: "var(--ui-accent, #10b981)" },
            children: `${tr("openTeamRadar")} →`,
          }),
        ],
      }),
    ],
  });
}

function RadarStatusChip() {
  const [open, setOpen] = useState(false);
  const data = useValue(liveDataAtom);
  useValue(localeOverrideAtom);
  useValue(appLocaleTickAtom);

  const summary = (data && data.summary) || {};
  const running = summary.counts ? (summary.counts.running || 0) : (summary.active_workers || 0);
  const blocked = summary.counts ? (summary.counts.blocked || 0) : 0;
  const fallback = summary.fallback_count || 0;
  const label = data
    ? `Radar ${running} ${tr("shortRun")}${blocked ? ` · ${blocked} ${tr("shortBlocked")}` : ""}${fallback ? ` !${fallback}` : ""}`
    : "Radar";
  const dotColor = running > 0 ? "#10b981" : blocked > 0 ? "#f59e0b" : null;

  const chipButton = jsxs("button", {
    type: "button",
    style: { whiteSpace: "nowrap", flexShrink: 0 },
    className: "inline-flex items-center gap-1 px-1.5 text-[0.6875rem] text-(--ui-text-tertiary,#9ca3af) hover:text-(--ui-text-primary,#f3f4f6) cursor-pointer",
    children: [
      dotColor && jsx("span", {
        style: { width: 6, height: 6, borderRadius: "9999px", background: dotColor, display: "inline-block" },
      }),
      label,
    ],
  });

  const trigger = jsx(PopoverTrigger, { asChild: true, children: chipButton });

  return jsxs(Popover, {
    open,
    onOpenChange: (next) => {
      setOpen(next);
      if (next) pollLiveOnce();
    },
    children: [
      Tip
        ? jsx(Tip, {
          side: "top",
          align: "end",
          boundary: "viewport",
          label: tr("radarChipTip"),
          children: trigger,
        }, "tip")
        : trigger,
      open
        ? jsx(PopoverContent, {
          side: "top",
          align: "end",
          sideOffset: 6,
          "data-chip-card": "team-radar",
          style: { width: 340, maxWidth: "calc(100vw - 16px)", padding: 0 },
          children: jsx(RadarPopoverCard, { close: () => setOpen(false) }),
        }, "card")
        : null,
    ],
  });
}

export default {
  id: ID,
  name: "Team Radar",
  defaultEnabled: true,
  register(ctx) {
    _ctx = ctx;
    let disposeLocaleWatch = null;
    try {
      if (ctx.i18n && typeof ctx.i18n.register === "function") {
        ctx.i18n.register(I18N_BUNDLES);
      }
      if (ctx.i18n && typeof ctx.i18n.onLocaleChange === "function") {
        disposeLocaleWatch = ctx.i18n.onLocaleChange(() => {
          appLocaleTickAtom.set(appLocaleTickAtom.get() + 1);
        });
      }
    } catch { /* noop */ }
    localeOverrideAtom.set(readStoredLocale(ctx));
    dockModeAtom.set(readStoredDockMode(ctx));

    const disposeBase = ctx.registerMany([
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
        id: "titlebar-toggle",
        area: TITLEBAR_AREAS.right,
        order: 40,
        render: () => jsx(RadarTitlebarToggle, {}),
      },
      {
        id: "status",
        area: STATUSBAR_AREAS.right,
        order: 125,
        render: () => jsx(RadarStatusChip, {}),
      },
      {
        id: "cmd-toggle-dock",
        area: "palette",
        data: {
          label: tr("cmdToggle"),
          run: () => toggleDockedPane(),
        },
      },
      {
        id: "cmd-open",
        area: "palette",
        data: {
          label: tr("cmdOpen"),
          run: () => host.navigate(ROUTE_PATH),
        },
      },
      {
        id: "cmd-cycle-dock",
        area: "palette",
        data: {
          label: tr("cmdCycle"),
          run: () => cycleDockMode(),
        },
      },
    ]);

    syncDockedPane();
    startSharedPolling();

    const cleanup = () => {
      stopSharedPolling();
      clearDockedPane();
      if (typeof disposeLocaleWatch === "function") {
        try { disposeLocaleWatch(); } catch { /* noop */ }
      }
      if (typeof disposeBase === "function") {
        try { disposeBase(); } catch { /* noop */ }
      }
      _ctx = null;
    };
    if (typeof ctx.onDispose === "function") {
      ctx.onDispose(cleanup);
    }
    return cleanup;
  },
};
