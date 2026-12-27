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
import { useEffect, useState } from "react";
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
    liveBadge: "LIVE",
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
    fallbacksSection: "Trocas de modelo",
    fallbacks24hTitle: "Alertas de troca de modelo (24h)",
    liveBadge: "AO VIVO",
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
    done: "concluído",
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
    kpiTodo: "A fazer",
    kpiDone: "Concluídas",
    shortRun: "exec",
    shortBlocked: "bloq",
    shortReady: "Prontas",
    shortQueued: "fila",
    shortDone: "feitas",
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

const REGISTERED_I18N_BUNDLES = {
  en: I18N_BUNDLES.en,
  pt: I18N_BUNDLES.pt,
  "pt-br": I18N_BUNDLES.pt,
};

const localeOverrideAtom = atom(null);
const appLocaleTickAtom = atom(0);

function normalizeLocale(v) {
  if (typeof v !== "string") return null;
  const lower = v.toLowerCase();
  if (lower === "en" || lower.startsWith("en-")) return "en";
  if (lower === "pt" || lower.startsWith("pt-")) return "pt";
  return null;
}

function readStoredLocale(ctx) {
  try {
    if (ctx && ctx.storage && typeof ctx.storage.get === "function") {
      const v = normalizeLocale(ctx.storage.get("locale", null));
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
  const override = normalizeLocale(localeOverrideAtom.get());
  if (override) return override;
  try {
    if (_ctx && _ctx.i18n) {
      let raw = null;
      if (typeof _ctx.i18n.locale === "string") raw = _ctx.i18n.locale;
      else if (typeof _ctx.i18n.getLocale === "function") raw = _ctx.i18n.getLocale();
      else if (typeof _ctx.i18n.current === "string") raw = _ctx.i18n.current;
      const loc = normalizeLocale(raw);
      if (loc) return loc;
      if (typeof _ctx.i18n.t === "function") {
        const probe = _ctx.i18n.t("runningTasks");
        if (probe === I18N_BUNDLES.pt.runningTasks) return "pt";
      }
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
  const loc = activeLocale();
  return (I18N_BUNDLES[loc] && I18N_BUNDLES[loc][key]) ||
    I18N_BUNDLES.en[key] || key;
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

const dockModeAtom = atom("hidden");
const paneVisibleAtom = atom(false);
const showIdleAtom = atom(false);
const expandedBlockAtom = atom(null);
const copiedIdAtom = atom(null);
const selectedBoardAtom = atom("");
const liveDataAtom = atom(null);
const liveErrorAtom = atom(null);
const boardsAtom = atom([]);
const allBoardsAtom = atom(false);
const dockSnapshotAtom = atom(null);

function wantsActiveBoards() {
  return dockModeAtom.get() === "always" && allBoardsAtom.get();
}

function setAllBoards(enabled) {
  allBoardsAtom.set(enabled);
  try { _ctx.storage?.set("allActiveBoards", enabled); } catch { /* session only */ }
  resetDockSnapshot();
  pollLiveOnce();
}

let _ctx = null;
let _paneDisposer = null;
let _pollDisposer = null;
let _pollInFlight = false;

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

function tx(en, pt) { return activeLocale() === "pt" ? pt : en; }

function health(data, error = null) {
  const flows = data?.active_flows || [];
  const state = (level, label, color = "var(--ui-text-secondary)") => ({ level, label, color });
  const warning = "var(--ui-warning, darkorange)";
  if (error || (data && !data.ok)) return state("offline", tx("Offline", "Sem conexão"));
  if (!data) return state("loading", tr("loading"));
  if (flows.some(f => f.pid_alive === false || f.loop_reason === "restarts"))
    return state("critical", tx("Critical", "Crítico"), "var(--ui-error, crimson)");
  if (data.summary?.counts?.blocked || flows.some(f => f.stalled || f.loop_reason))
    return state("degraded", tx("Degraded", "Degradado"), warning);
  if (flows.some(f => f.high_burn || f.model_status === "fallback") || data.fallback_alerts?.some(a => a.live))
    return state("attention", tx("Attention", "Atenção"), warning);
  if (hasActiveKanbanWork(data)) return state("healthy", tx("Healthy", "Normal"), "var(--ui-success, seagreen)");
  return state("idle", tx("Idle", "Ocioso"));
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
  const wasActive = wantsActiveBoards();
  dockModeAtom.set(mode);
  if (wasActive !== wantsActiveBoards()) {
    resetDockSnapshot();
    if (wantsActiveBoards()) pollLiveOnce();
  }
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

const lastGoodAtom = atom(0);
let _pollAgain = false;
let pollGeneration = 0;

function resetDockSnapshot() {
  pollGeneration++;
  dockSnapshotAtom.set(null);
}

function activeBoardSnapshot(res) {
  if (!Array.isArray(res.active_boards) || typeof res.partial !== "boolean" ||
      !res.active_boards.every(g => g?.board && Array.isArray(g.active_flows) &&
        g.active_flows.length && g.active_flows.every(f => f?.task_id && f.profile))) {
    return {ok: false};
  }
  const groups = res.active_boards.map(group => applyThresholds({...group, ok: true}));
  return {ok: true, groups, partial: res.partial || !res.ok,
    active_flows: groups.flatMap(g => g.active_flows), collected_at: res.collected_at};
}

function switchBoard(board) {
  resetDockSnapshot();
  selectedBoardAtom.set(board);
  liveDataAtom.set(null);
  liveErrorAtom.set(null);
  lastGoodAtom.set(0);
  expandedBlockAtom.set(null);
  pollLiveOnce();
}

async function pollLiveOnce() {
  if (!_ctx) return;
  if (_pollInFlight) {
    _pollAgain = true;
    return;
  }
  _pollInFlight = true;
  _ticksSincePoll = 0;
  const ctx = _ctx;
  const board = selectedBoardAtom.get();
  const generation = pollGeneration;
  const stale = () => ctx !== _ctx || generation !== pollGeneration || board !== selectedBoardAtom.get();
  let dock = null;
  let timer;
  try {
    let path = board ? `/live?board=${encodeURIComponent(board)}` : "/live";
    if (wantsActiveBoards()) path += `${board ? "&" : "?"}active_boards=true`;
    const res = await Promise.race([
      ctx.rest(path, {timeoutMs: 12000}),
      new Promise((_, reject) => { timer = setTimeout(() => reject(new Error("timeout")), 12500); }),
    ]);
    if (stale()) return;
    if (!res?.board || (board && res.board !== board)) throw new Error("backend");
    if (wantsActiveBoards()) {
      dock = activeBoardSnapshot(res);
      if (Array.isArray(res.boards)) boardsAtom.set(res.boards);
      dockSnapshotAtom.set(dock);
    }
    if (!res.ok || !res.summary?.counts) throw new Error(res.ok === false ? "board" : "backend");
    const {active_boards, partial, ...selected} = res;
    const snapshot = applyThresholds(selected);
    if (!board) selectedBoardAtom.set(res.board);
    lastGoodAtom.set(Date.now() / 1000);
    liveDataAtom.set(snapshot);
    liveErrorAtom.set(null);
    emitTransitionAlerts(snapshot);
    syncDockedPane();
  } catch (e) {
    if (stale()) return;
    if (!dock) dockSnapshotAtom.set(null);
    liveDataAtom.set(null);
    liveErrorAtom.set(e?.message === "board" ? "board" : "backend");
  } finally {
    clearTimeout(timer);
    _pollInFlight = false;
    if (_pollAgain) {
      _pollAgain = false;
      if (_ctx) pollLiveOnce();
    }
  }
}

async function pollBoardsOnce() {
  if (!_ctx || wantsActiveBoards()) return;
  const ctx = _ctx;
  const generation = pollGeneration;
  try {
    const res = await ctx.rest("/boards");
    if (ctx === _ctx && generation === pollGeneration && Array.isArray(res?.boards)) {
      boardsAtom.set(res.boards);
    }
  } catch { /* noop */ }
}

const POLL_TICK_MS = 5000;
let _ticksSincePoll = 0;

function windowHidden() {
  return typeof document !== "undefined" && document.visibilityState === "hidden";
}

function pollTicks() {
  const data = liveDataAtom.get();
  const dock = wantsActiveBoards() ? dockSnapshotAtom.get() : null;
  const running = Boolean(data?.active_flows?.length || data?.summary?.counts?.running || dock?.active_flows?.length);
  // Without a complete reading, assume there is something to watch.
  const idle = Boolean(data) && !running && !dock?.partial;
  if (windowHidden()) return running ? 3 : 6;
  return idle ? 3 : 1;
}

function startSharedPolling() {
  stopSharedPolling();
  pollBoardsOnce();
  pollLiveOnce();
  // A slow collection should skip a tick, not queue a back-to-back scan.
  const tick = () => { if (++_ticksSincePoll >= pollTicks() && !_pollInFlight) pollLiveOnce(); };
  const onReturn = () => { if (!windowHidden() && !_pollInFlight) pollLiveOnce(); };
  let stopTimer;
  if (_ctx && typeof _ctx.setInterval === "function") {
    stopTimer = _ctx.setInterval(tick, POLL_TICK_MS);
  } else {
    const id = setInterval(tick, POLL_TICK_MS);
    stopTimer = () => clearInterval(id);
  }
  const watch = typeof document !== "undefined" && typeof document.addEventListener === "function";
  if (watch) document.addEventListener("visibilitychange", onReturn);
  _pollDisposer = () => {
    if (watch) document.removeEventListener("visibilitychange", onReturn);
    if (typeof stopTimer === "function") stopTimer();
  };
}

function stopSharedPolling() {
  resetDockSnapshot();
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

function fmtCount(n) {
  const v = Number(n);
  if (!Number.isFinite(v)) return "0";
  try {
    return v.toLocaleString(activeLocale() === "pt" ? "pt-BR" : "en-US");
  } catch {
    return String(v);
  }
}

function fmtCost(usd) {
  if (usd == null || Number.isNaN(usd) || Number(usd) <= 0) return null;
  const v = Number(usd);
  return v < 0.01 ? `$${v.toFixed(4)}` : `$${v.toFixed(2)}`;
}

function fmtTs(ts) {
  if (!ts) return "";
  try {
    return new Date(ts * 1000).toLocaleTimeString(activeLocale() === "pt" ? "pt-BR" : "en-US", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  } catch {
    return "";
  }
}

function stateLabel(state) {
  switch (state) {
    case "working": return tx("working", "trabalhando");
    case "blocked": return tx("blocked", "bloqueado");
    case "ready": return tx("ready", "pronta");
    case "idle": return tx("idle", "ocioso");
    default: return state || "";
  }
}

function modeLabel(mode) {
  switch (mode) {
    case "primary": return tx("Primary", "Primário");
    case "fallback": return tx("Fallback", "Troca de modelo");
    case "override": return tx("Override", "Substituição");
    case "unknown": return tx("Unknown", "Desconhecido");
    default: return mode || tx("Unknown", "Desconhecido");
  }
}

function toolName(tool) {
  return typeof tool === "string" ? tool : (tool?.name || tool?.tool || "?");
}

function toolTime(tool) {
  return typeof tool === "object" && tool ? fmtTs(tool.timestamp || tool.ts) : "";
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
        title: `${tr("totalSessionTokens")}: ${fmtCount(totalTok)} (${tx("in", "entrada")} ${fmtCount(inTok)} + ${tx("out", "saída")} ${fmtCount(outTok)} + ${tx("cache", "cache")} ${fmtCount(cacheTok)}${reasonTok > 0 ? ` | ${tx("think", "raciocínio")} ${fmtCount(reasonTok)}` : ""})`,
        children: `tot ${fmtTokens(totalTok)}`,
      }),
      ctxTok != null && jsx("span", {
        className: "px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-300 border border-sky-500/30",
        title: `${tr("currentContext")}: ${fmtCount(ctxTok)}`,
        children: `ctx ${fmtTokens(ctxTok)}`,
      }),
      (inTok > 0 || outTok > 0) && jsx("span", {
        className: "px-1.5 py-0.5 rounded bg-white/5 text-(--ui-text-secondary,#d1d5db) border border-white/10",
        title: `${tx("Input", "Entrada")}: ${fmtCount(inTok)} | ${tx("Output", "Saída")}: ${fmtCount(outTok)}`,
        children: `in ${fmtTokens(inTok)} · out ${fmtTokens(outTok)}`,
      }),
      cacheTok > 0 && jsx("span", {
        className: "px-1.5 py-0.5 rounded bg-white/5 text-(--ui-text-tertiary,#9ca3af) border border-white/10",
        title: `${tx("Cache read/write", "Leitura/gravação de cache")}: ${fmtCount(cacheTok)}`,
        children: `cache ${fmtTokens(cacheTok)}`,
      }),
      reasonTok > 0 && jsx("span", {
        className: "px-1.5 py-0.5 rounded bg-purple-500/15 text-purple-300 border border-purple-500/30",
        title: `${tx("Reasoning tokens", "Tokens de raciocínio")}: ${fmtCount(reasonTok)}`,
        children: `think ${fmtTokens(reasonTok)}`,
      }),
      apiCalls > 0 && jsx("span", {
        className: "px-1.5 py-0.5 rounded bg-white/5 text-(--ui-text-tertiary,#9ca3af) border border-white/10",
        title: `${tx("API calls", "Chamadas de API")}: ${fmtCount(apiCalls)}`,
        children: `${apiCalls} API`,
      }),
      toolCalls > 0 && jsx("span", {
        className: "px-1.5 py-0.5 rounded bg-white/5 text-(--ui-text-tertiary,#9ca3af) border border-white/10",
        title: `${tx("Tool calls", "Chamadas de ferramenta")}: ${fmtCount(toolCalls)}`,
        children: `${toolCalls} ${tx("tools", "ferramentas")}`,
      }),
      msgs > 0 && jsx("span", {
        className: "px-1.5 py-0.5 rounded bg-white/5 text-(--ui-text-tertiary,#9ca3af) border border-white/10",
        children: `${msgs} ${tx("msgs", "mensagens")}`,
      }),
      cost && jsx("span", {
        className: "px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30",
        children: cost,
      }),
    ],
  });
}

function loopWarning(reason) {
  if (!reason) return null;
  const evidence = {
    repeat: tx("repeated calls", "chamadas repetidas"), error: tx("recurring errors", "erros recorrentes"),
    burn: tx("usage without visible progress", "consumo sem progresso visível"),
    restarts: tx("repeated restarts", "reinícios repetidos"),
  };
  return jsx("strong", {className: "text-xs", children: tx("Possible loop", "Possível loop") + " · " + (evidence[reason] || tx("inspect task", "verifique a tarefa"))});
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
      loopWarning(flow.loop_reason),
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
                children: `${tx("hb", "sinal")} ${fmtDuration(flow.heartbeat_age_seconds)} ${tr("hbAgo")}`,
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
            title: modeLabel(mode),
            children: modeLabel(mode),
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
                  children: `${s.provider ? `${s.provider}/` : ""}${s.model || "?"} · ${s.active ? tr("active") : tr("done")} · ${s.tool_call_count || 0} ${tx("tools", "ferramentas")}`,
                }),
              ],
            }, s.session_id || idx)
          ),
        ],
      }),

      tools.length > 0 && jsxs("div", {
        className: "border-t border-white/10 pt-2 flex flex-wrap items-center gap-1.5",
        children: [
          jsx("span", { className: "text-[10px] uppercase tracking-wider text-(--ui-text-tertiary,#9ca3af) mr-1", children: tx("Tools:", "Ferramentas:") }),
          tools.slice(0, 5).map((t, idx) =>
            jsxs("span", {
              className: "text-[11px] font-mono px-1.5 py-0.5 rounded bg-black/25 border border-white/10",
              children: [
                toolTime(t) && jsx("span", { className: "text-(--ui-text-tertiary,#9ca3af) mr-1", children: toolTime(t) }),
                jsx("span", { className: "font-semibold", children: toolName(t) }),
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
            title: stateLabel(m.state),
            children: stateLabel(m.state),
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
            title: modeLabel(mode),
            children: modeLabel(mode),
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
                  f.tool_call_count > 0 && jsx("span", { children: `${f.tool_call_count} ${tx("tools", "ferramentas")}` }),
                  f.heartbeat_age_seconds != null && jsx("span", { children: `${tx("hb", "sinal")} ${fmtDuration(f.heartbeat_age_seconds)}` }),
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
        "aria-pressed": active,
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

// Synthetic data belongs only to the page. Never publish it to polling or notifications.
function demoSnapshot(tick) {
  const now = Math.floor(Date.now() / 1000);
  const flows = ["Nova", "Orion"].map((profile, i) => ({
    profile, task_id: `demo-${i}`, task_title: i ? tx("Review changes", "Revisar alterações") : tx("Build report", "Gerar relatório"),
    elapsed_seconds: 90 + i * 60 + tick * 3, actual_model: i ? "Demo-S" : "Demo-L",
    configured_model: "Demo-L", model_status: i ? "fallback" : "primary",
    last_activity: tx("Simulated task running", "Tarefa simulada em execução"),
    heartbeat_age_seconds: 4 + tick, worker_pid: 9000 + i, pid_alive: true,
    input_tokens: 3000 + tick * 100, output_tokens: 500 + i * 300,
    total_tokens: 3500 + tick * 100 + i * 300, cost_usd: 0.012 + tick * .001,
    tool_call_count: tick + 2, api_call_count: tick + 3,
    recent_tools: [{name: tick % 2 ? "read_file" : "search_files", timestamp: now - 15 - tick}],
  }));
  const usage = Array.from({length: 14}, (_, i) => {
    const f = flows[i % 2];
    return { profile: f.profile, model: f.actual_model, task_id: `demo-${i}`,
      ts: now - Math.floor(i / 2) * 86400 - (i % 2) * 240 - 90,
      tokens: f.total_tokens + i * 230, cost: f.cost_usd + i * .002, calls: i + 3, cache: 500, duration: 90 + i };
  });
  return {ok: true, board: "DEMO", collected_at: now, active_flows: flows,
    members: flows.map(f => ({profile: f.profile, state: "working", counts: {running: 1}})),
    summary: {counts: {running: 2, done: 12}, fallback_count: 1},
    fallback_alerts: [{profile: "Orion", task_id: "demo-1", actual_model: "Demo-S", expected_model: "Demo-L", live: true, when: now - 45}],
    history: {ok: true, board: "DEMO", partial: false, usage,
      events: usage.map(({ts, profile, task_id}, i) => ({ts, profile, task_id, kind: i < 2 ? "started" : "completed"}))}};
}

function ConnectionNotice({error}) {
  const last = useValue(lastGoodAtom);
  return jsxs("div", {role: "status", className: "text-xs rounded border p-2", children: [
    error === "board" ? tx("Board unavailable. Check the selected board.", "Quadro indisponível. Confira o quadro selecionado.") :
      tx("Offline. Check gateway connectivity and enable Team Radar on the server.", "Sem conexão. Confira o gateway e ative o Team Radar no servidor."),
    last ? ` · ${tr("updated")} ${fmtTs(last)}` : null,
    jsx("button", {type: "button", className: "cursor-pointer underline px-2", onClick: () => {pollLiveOnce(); pollBoardsOnce();}, children: tx("Retry", "Tentar novamente")}),
  ]});
}

function TeamRadarPage({ ctx }) {
  const boards = useValue(boardsAtom);
  const selectedBoard = useValue(selectedBoardAtom);
  const [tab, setTab] = useState("overview");
  const [demo, setDemo] = useState(false);
  const [tick, setTick] = useState(0);
  const live = useValue(liveDataAtom);
  const failure = useValue(liveErrorAtom);
  useValue(localeOverrideAtom);
  useValue(appLocaleTickAtom);
  const data = demo ? demoSnapshot(tick) : live;
  const error = !demo && failure;
  useEffect(() => {
    if (!demo) return;
    const id = setInterval(() => setTick(n => n + 1), 3000);
    return () => clearInterval(id);
  }, [demo]);
  const state = health(data, error);
  const sections = [
    ["overview", tx("Overview", "Visão geral")], ["activity", tx("Activity", "Atividade")],
    ["usage", tx("Usage", "Consumo")], ["alerts", tx("Alerts", "Alertas")],
  ];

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
                  ? `${data.board} · ${state.label} · ${fmtTs(data.collected_at)}`
                  : tr("subtitleDefault"),
              }),
            ],
          }),
          jsxs("div", {
            className: "flex flex-wrap items-center gap-2",
            children: [
              jsxs("div", {
                className: "flex items-center gap-1.5",
                children: [
                  jsx("span", { className: "text-[11px] text-(--ui-text-tertiary,#9ca3af)", children: tr("sidePaneLabel") }),
                  jsx(DockModeSelector, {}),
                ],
              }),
              !demo && boards.length > 0 && jsx("select", {
                "aria-label": tx("Board", "Quadro"),
                value: selectedBoard || (data && data.board) || "",
                onChange: (e) => {
                  switchBoard(e.target.value);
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
              !demo && jsx("button", {
                type: "button",
                onClick: () => { pollLiveOnce(); pollBoardsOnce(); },
                className: "text-xs rounded border border-white/15 px-2.5 py-1.5 hover:bg-white/5 cursor-pointer",
                children: tr("refresh"),
              }),
            ],
          }),
        ],
      }),

      jsxs("nav", {
        "aria-label": tx("Team Radar views", "Visões do Team Radar"),
        className: "flex flex-wrap items-center gap-2 text-xs",
        children: [
          sections.map(([id, label]) => jsx("button", {
            type: "button", "aria-pressed": tab === id, onClick: () => setTab(id),
            className: "cursor-pointer px-2 py-1.5",
            style: {borderBottom: `2px solid ${tab === id ? "var(--ui-accent, currentColor)" : "transparent"}`, fontWeight: tab === id ? 600 : 400},
            children: label,
          }, id)),
          jsx("button", {
            type: "button", "aria-pressed": demo,
            className: "cursor-pointer rounded border px-2 py-1.5",
            onClick: () => {setDemo(!demo); setTab("overview"); setTick(0);},
            children: demo ? tx("Exit demo", "Sair da demonstração") : tx("Start demo", "Iniciar demonstração"),
          }),
        ],
      }),
      demo && jsx("strong", {role: "status", className: "text-xs", children: tx("Demo · simulated data on this page only", "Demonstração · dados simulados só nesta página")}),
      error && jsx(ConnectionNotice, {error}),
      tab === "alerts" ? jsx(AlertSettings, {data}) : !data ? (!error && tr("loading")) :
        tab !== "overview" ? jsx(Insights, {tab, board: data.board, demo: demo ? data.history : null}, `${demo}:${data.board}`) :
        jsxs("div", {className: "flex flex-col gap-5", children: [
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
                children: `${tr("fallbacksSection")} (24h): ${summary.fallback_count || alerts.length}`,
              }),
            ],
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
                    sw.live && jsx("span", { className: "text-[10px] font-semibold px-1.5 py-0.5 rounded bg-red-500/20 text-red-300", children: tr("liveBadge") }),
                    jsx("strong", { children: sw.profile }),
                    sw.task_id && jsx("code", { className: "text-[11px] opacity-75", children: `#${sw.task_id}` }),
                    jsx("span", { children: `${sw.expected_model || "?"} → ${sw.actual_model || "?"}` }),
                  ],
                }, idx)
              ),
            ],
          }),
        ]}),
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
      loopWarning(flow.loop_reason),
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
            title: modeLabel(mode),
            children: modeLabel(mode),
          }),
          flow.stalled && jsx("span", {
            className: "text-[9px] font-semibold uppercase px-1.5 py-0.5 rounded-full bg-red-500/20 text-red-300 border border-red-500/40",
            title: flow.pid_alive === false ? tx("Worker PID dead", "PID do worker morto") : `${tx("Heartbeat", "Último sinal")} ${fmtDuration(flow.heartbeat_age_seconds)}`,
            children: tr("stalled"),
          }),
          flow.high_burn && jsx("span", {
            className: "text-[9px] font-semibold uppercase px-1.5 py-0.5 rounded-full bg-amber-500/20 text-amber-200 border border-amber-500/40",
            title: `${tx("Total", "Total")}: ${fmtCount(flow.total_tokens || 0)} | ${tx("Context", "Contexto")}: ${fmtCount(flow.context_tokens || 0)}`,
            children: tr("highBurn"),
          }),
        ],
      }),

      (hasTelemetry || tools.length > 0 || subagents.length > 0) && jsxs("details", {
        children: [
          jsx("summary", {className: "cursor-pointer text-xs", children: tx("Technical details", "Detalhes técnicos")}),
          hasTelemetry && jsxs("div", {
            className: "flex flex-wrap gap-1 text-[10px] font-mono text-(--ui-text-tertiary,#9ca3af)",
            children: [
              totalTok > 0 && jsx("span", {
                className: "px-1 py-0.5 rounded bg-amber-500/15 text-amber-200 font-semibold",
                title: `${tr("totalSessionTokens")}: ${fmtCount(totalTok)} (${tx("in", "entrada")} ${fmtCount(inTok)} + ${tx("out", "saída")} ${fmtCount(outTok)} + ${tx("cache", "cache")} ${fmtCount(cacheTok)}${reasonTok > 0 ? ` | ${tx("think", "raciocínio")} ${fmtCount(reasonTok)}` : ""})`,
                children: `tot ${fmtTokens(totalTok)}`,
              }),
              ctxTok != null && jsx("span", {
                className: "px-1 py-0.5 rounded bg-sky-500/15 text-sky-300",
                title: `${tr("currentContext")}: ${fmtCount(ctxTok)}`,
                children: `ctx ${fmtTokens(ctxTok)}`,
              }),
              (inTok > 0 || outTok > 0) && jsx("span", {
                className: "px-1 py-0.5 rounded bg-white/5 text-(--ui-text-secondary,#d1d5db)",
                title: `${tx("Input", "Entrada")}: ${fmtCount(inTok)} | ${tx("Output", "Saída")}: ${fmtCount(outTok)}`,
                children: `in ${fmtTokens(inTok)} · out ${fmtTokens(outTok)}`,
              }),
              cacheTok > 0 && jsx("span", {
                className: "px-1 py-0.5 rounded bg-white/5",
                title: `${tx("Cache read/write", "Leitura/gravação de cache")}: ${fmtCount(cacheTok)}`,
                children: `cache ${fmtTokens(cacheTok)}`,
              }),
              reasonTok > 0 && jsx("span", {
                className: "px-1 py-0.5 rounded bg-purple-500/15 text-purple-300",
                title: `${tx("Reasoning tokens", "Tokens de raciocínio")}: ${fmtCount(reasonTok)}`,
                children: `think ${fmtTokens(reasonTok)}`,
              }),
              apiCalls > 0 && jsx("span", { className: "px-1 py-0.5 rounded bg-white/5", title: `${tx("API calls", "Chamadas de API")}: ${fmtCount(apiCalls)}`, children: `${apiCalls} API` }),
              toolCalls > 0 && jsx("span", { className: "px-1 py-0.5 rounded bg-white/5", title: `${tx("Tool calls", "Chamadas de ferramenta")}: ${fmtCount(toolCalls)}`, children: `${toolCalls} ${tx("tools", "ferramentas")}` }),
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
                      children: `${s.active ? tr("active") : tr("done")} · ${s.tool_call_count || 0} ${tx("tools", "ferramentas")}`,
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
                title: toolTime(t) ? `${toolTime(t)} · ${toolName(t)}` : toolName(t),
                children: toolName(t),
              }, idx)
            ),
          }),
        ],
      }),
    ],
  });
}

function RadarDockedPane() {
  const boards = useValue(boardsAtom);
  const selectedBoard = useValue(selectedBoardAtom);
  const pinned = useValue(dockModeAtom) === "always";
  const allBoards = useValue(allBoardsAtom) && pinned;
  const selected = useValue(liveDataAtom);
  const dock = useValue(dockSnapshotAtom);
  const data = allBoards ? dock : selected;
  const liveError = useValue(liveErrorAtom);
  const error = allBoards && dock ? null : liveError;
  const incomplete = allBoards && (dock?.partial || dock?.ok === false);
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
  const state = health(data, error);
  const dotColor = state.color;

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
                "aria-label": tr("refreshNow"),
                className: "text-[11px] px-1.5 py-0.5 rounded border border-white/15 hover:bg-white/10 cursor-pointer",
                children: "↻",
              }),
              jsx("button", {
                type: "button",
                onClick: () => host.navigate(ROUTE_PATH),
                title: tr("openFullPageTip"),
                "aria-label": tr("openFullPageTip"),
                className: "text-[11px] px-1.5 py-0.5 rounded border border-(--ui-stroke-secondary,rgba(255,255,255,0.15)) hover:bg-white/10 cursor-pointer",
                children: "↗",
              }),
              jsx("button", {
                type: "button",
                onClick: () => setDockMode("hidden"),
                title: tr("hidePaneTip"),
                "aria-label": tr("hidePaneTip"),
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
          pinned && jsxs("label", {
            className: "flex items-center gap-1 text-[11px] cursor-pointer",
            children: [
              jsx("input", {type: "checkbox", checked: allBoards,
                onChange: e => setAllBoards(e.target.checked)}),
              tx("All active boards", "Todos os quadros ativos"),
            ],
          }),
          !allBoards && boards.length > 1 && jsx("select", {
                "aria-label": tx("Board", "Quadro"),
            value: selectedBoard || (data && data.board) || "",
            onChange: (e) => {
              switchBoard(e.target.value);
            },
            className: "text-[10px] rounded border border-white/15 bg-black/25 px-1.5 py-0.5 max-w-[120px]",
            children: boards.map((b) =>
              jsx("option", { value: b.slug, children: b.slug }, b.slug)
            ),
          }),
        ],
      }),

      !allBoards && data && jsxs("div", {
        className: "flex flex-wrap gap-1 text-[10px]",
        children: [
          jsx("span", {children: state.label}),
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
            children: `!${summary.fallback_count || alerts.length} ${tx("fb", "troca")}`,
          }),
        ],
      }),

      error && jsx(ConnectionNotice, {error}),
      incomplete && jsx("div", {role: "status", className: "text-xs rounded border p-2", children:
        dock.ok ? tx("Incomplete: some boards could not be read.", "Dados incompletos: alguns quadros não puderam ser lidos.")
          : tx("All active boards unavailable. Check the server plugin version.",
            "Visão de todos os quadros ativos indisponível. Confira a versão do plugin no servidor.")}),
      !error && (!incomplete || activeFlows.length > 0) && (activeFlows.length > 0
        ? (allBoards ? dock.groups : [data]).map(group => jsxs("section", {
          className: "flex flex-col gap-2",
          children: [
            jsx("h3", {
              className: "text-[10px] font-semibold tracking-wider text-emerald-400 break-words",
              children: `${allBoards ? group.board + " · " : ""}${tr("runningSection")} (${group.active_flows.length})`,
            }),
            group.active_flows.map(flow => jsx(DockedFlowCard, {flow}, flow.task_id)),
          ],
        }, group.board))
        : jsx("div", {
          className: "text-[11px] text-(--ui-text-tertiary,#9ca3af) rounded border border-(--ui-stroke-secondary,rgba(255,255,255,0.1)) bg-(--ui-surface-secondary,rgba(255,255,255,0.02)) px-2.5 py-3 text-center",
          children: data ? tr("noActive") : tr("loading"),
        })),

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
                  "aria-expanded": isOpen,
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
        const visibleMembers = showIdle ? members : activeMembers;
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
                    title: stateLabel(m.state),
                    children: stateLabel(m.state),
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
                idleMembers.length > 0 && jsx("button", {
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
            children: `${tr("fallbacksSection")} (${alerts.length})`,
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
  const dotColor = health(data, useValue(liveErrorAtom)).color;
  const toggleLabel = visible ? tr("hidePaneTip") : tr("showPaneTip");

  return jsxs("button", {
    type: "button",
    onClick: () => toggleDockedPane(),
    title: toggleLabel,
    "aria-label": toggleLabel,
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

function liveTotals(flows) {
  const tokens = flows.reduce((n, f) => n + (f.total_tokens || 0), 0);
  const known = flows.filter(f => Number.isFinite(f.cost_usd));
  const cost = known.reduce((n, f) => n + f.cost_usd, 0);
  const estimate = known.length ? `${fmtCost(cost) || "$0.00"} ${tx("est.", "estim.")}` : "—";
  return `${fmtTokens(tokens)} tokens · ${estimate}${known.length && known.length < flows.length ? tx(" (partial)", " (parcial)") : ""}`;
}

function RadarPopoverCard({ close }) {
  const boards = useValue(boardsAtom);
  const selectedBoard = useValue(selectedBoardAtom);
  const data = useValue(liveDataAtom);
  const error = useValue(liveErrorAtom);
  const visible = useValue(paneVisibleAtom);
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
  const state = health(data, error);
  const dotColor = state.color;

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
                children: `Team Radar · ${state.label}`,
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
                "aria-label": tx("Board", "Quadro"),
                value: selectedBoard || (data && data.board) || "",
                onChange: (e) => {
                  switchBoard(e.target.value);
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
                "aria-label": tr("refreshNow"),
                className: "text-[11px] px-1.5 py-0.5 rounded border border-white/15 hover:bg-white/10 cursor-pointer",
                children: "↻",
              }),
            ],
          }),
        ],
      }),

      data && jsxs("div", {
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
            children: `!${summary.fallback_count || alerts.length} ${tx("fb", "troca")}`,
          }),
        ],
      }),

      jsxs("div", {
        style: { display: "flex", flexDirection: "column", gap: 8, padding: "2px 12px 10px", overflowY: "auto", minHeight: 0 },
        children: [
          error && jsx(ConnectionNotice, {error}),
          !error && !data && tr("loading"),
          activeFlows.map(f => jsxs("div", {
            className: "flex flex-wrap justify-between gap-1 text-xs",
            style: {overflowWrap: "anywhere"},
            children: [jsx("strong", {children: f.profile}),
              loopWarning(f.loop_reason) || (f.stalled ? tr("stalled") : f.high_burn ? tr("highBurn") :
                f.model_status === "fallback" ? modeLabel("fallback") : tr("runningSection")),
              jsx("span", {children: fmtDuration(f.elapsed_seconds)})],
          }, `${f.profile}:${f.task_id}`)),
          blockedList.map(bt => jsx("div", {className: "text-xs", children: `${bt.profile} · ${tr("blockedSection")} #${bt.id}`}, bt.id)),
          data && !running && !blocked && tr("noActive"),
          activeFlows.length > 0 && jsx("div", {className: "text-xs border-t pt-2", children: liveTotals(activeFlows)}),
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
  const state = health(data, useValue(liveErrorAtom));
  const dotColor = state.color;
  const label = data && state.level === "healthy" ? `Radar ${running} ${tr("shortRun")}` :
    `Radar · ${state.label}${blocked ? ` · ${blocked} ${tr("shortBlocked")}` : ""}`;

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

// BEGIN alerts
// Team Radar alert preferences (plugin-local) and notification transitions.
const ALERT_PREFS_KEY = "alertPreferences";
const ALERT_LIMITS = { stallSeconds: 180, totalTokens: 2_000_000, contextTokens: 160_000 };
const alertPrefsAtom = atom({ ...ALERT_LIMITS });
let alertStorage = null;
let alertPrevious = null;

function validAlertLimit(value) {
  return Number.isSafeInteger(value) && value > 0;
}

function initAlerts(ctx) {
  alertStorage = ctx?.storage;
  alertPrevious = null;
  let saved;
  try { saved = alertStorage?.get(ALERT_PREFS_KEY, null); } catch { /* use defaults */ }
  const prefs = {
    ...ALERT_LIMITS,
    notifications: {},
    mutedProfiles: Array.isArray(saved?.mutedProfiles)
      ? [...new Set(saved.mutedProfiles.filter((profile) => typeof profile === "string" && profile.length > 0))] : [],
  };
  for (const key of Object.keys(ALERT_LIMITS)) {
    if (validAlertLimit(saved?.[key])) prefs[key] = saved[key];
  }
  for (const key of Object.keys(ALERT_LABELS)) {
    prefs.notifications[key] = saved?.notifications?.[key] !== false;
  }
  alertPrefsAtom.set(prefs);
}

function storeAlertPrefs(patch) {
  const prefs = { ...alertPrefsAtom.get(), ...patch };
  alertPrefsAtom.set(prefs);
  try { alertStorage?.set(ALERT_PREFS_KEY, prefs); } catch { /* keep session preferences */ }
}

function alertFlowFlags(flow, prefs) {
  return {
    stalled: flow.pid_alive === false ||
      (Number.isFinite(flow.heartbeat_age_seconds) && flow.heartbeat_age_seconds >= prefs.stallSeconds),
    high_burn: (Number.isFinite(flow.total_tokens) && flow.total_tokens >= prefs.totalTokens) ||
      (Number.isFinite(flow.context_tokens) && flow.context_tokens >= prefs.contextTokens),
  };
}

function applyThresholds(res) {
  if (!res?.ok) return res;
  const prefs = alertPrefsAtom.get();
  const enrich = (flows) => flows.map((flow) => ({ ...flow, ...alertFlowFlags(flow, prefs) }));
  return {
    ...res,
    active_flows: enrich(res.active_flows ?? []),
    members: (res.members ?? []).map((member) => ({ ...member, active_flows: enrich(member.active_flows ?? []) })),
  };
}

const ALERT_LABELS = {
  stalled: ["Stalled", "Travado"],
  fallback: ["Fallback", "Troca de modelo"],
  blocked: ["Blocked", "Bloqueado"],
  done: ["Task completed", "Tarefa concluída"],
  subagent: ["Subagent started", "Subagente iniciado"],
  highBurn: ["High token burn", "Alto consumo de tokens"],
  possibleLoop: ["Possible loop", "Possível loop"],
  allDone: ["All tasks done", "Todas as tarefas concluídas"],
};

function sendRadarAlert(kind, profile, body, tone) {
  const prefs = alertPrefsAtom.get();
  if (prefs.notifications?.[kind] === false || prefs.mutedProfiles?.includes(profile)) return;
  const label = tx(...ALERT_LABELS[kind]);
  const message = profile ? `${label} (${profile})` : label;
  notifyOsSafe(`Team Radar · ${message}`, body);
  if (tone) petSaySafe(`${message}: ${body}`, tone);
}

function alertFlowKey(flow) {
  return JSON.stringify([flow.profile, flow.task_id, flow.session_id ?? flow.started_at ?? null]);
}

function alertFallbackKey(fallback) {
  // A live fallback can appear later as a historical fallback without task_id.
  return JSON.stringify([fallback.profile, fallback.actual_model,
    fallback.when ?? fallback.session_id ?? fallback.task_id ?? null]);
}

function emitTransitionAlerts(res) {
  if (!res?.ok) return;
  const previous = alertPrevious;
  alertPrevious = res;
  if (!previous || previous.board !== res.board) return;

  const fallbacks = new Set((previous.fallback_alerts ?? []).map(alertFallbackKey));
  for (const row of res.fallback_alerts ?? []) {
    const key = alertFallbackKey(row);
    if (fallbacks.has(key)) continue;
    fallbacks.add(key);
    sendRadarAlert("fallback", row.profile, `${row.expected_model ?? "?"} → ${row.actual_model ?? "?"}`, "wait");
  }

  const prefs = alertPrefsAtom.get();
  const oldFlows = new Map((previous.active_flows ?? []).map((flow) => [alertFlowKey(flow), flow]));
  const childKey = (flow, child) => JSON.stringify([flow.profile, child.session_id]);
  const children = new Set((previous.active_flows ?? []).flatMap((flow) =>
    (flow.subagents ?? []).map((child) => childKey(flow, child))));
  const currentFlows = new Set();
  for (const flow of res.active_flows ?? []) {
    const key = alertFlowKey(flow);
    if (currentFlows.has(key)) continue;
    currentFlows.add(key);
    const old = oldFlows.get(key);
    // Re-evaluate the baseline at current limits: editing a preference is not an event.
    const before = old ? alertFlowFlags(old, prefs) : {};
    const after = alertFlowFlags(flow, prefs);
    const task = `#${flow.task_id}`;
    if (after.stalled && !before.stalled) sendRadarAlert("stalled", flow.profile, task, "error");
    if (after.high_burn && !before.high_burn) {
      const tokens = flow.context_tokens >= prefs.contextTokens
        ? tx(`${fmtTokens(flow.context_tokens)} context tokens`, `${fmtTokens(flow.context_tokens)} tokens de contexto`)
        : tx(`${fmtTokens(flow.total_tokens)} total tokens`, `${fmtTokens(flow.total_tokens)} tokens no total`);
      sendRadarAlert("highBurn", flow.profile, `${task} · ${tokens}`);
    }
    if (flow.loop_reason && !old?.loop_reason) sendRadarAlert("possibleLoop", flow.profile, task, "wait");
    for (const child of flow.subagents ?? []) {
      const childId = childKey(flow, child);
      if (!child.session_id || children.has(childId)) continue;
      children.add(childId);
      sendRadarAlert("subagent", flow.profile, task);
    }
  }

  const oldMembers = new Map((previous.members ?? []).map((member) => [member.profile, member]));
  const blockedCount = (member) => member?.counts?.blocked || (member?.state === "blocked" ? 1 : 0);
  for (const member of res.members ?? []) {
    const count = blockedCount(member);
    if (!count) continue;
    const old = oldMembers.get(member.profile);
    const oldIds = new Set((old?.blocked_tasks ?? []).map((task) => task.id));
    const newIds = (member.blocked_tasks ?? []).filter((task) => task.id != null && !oldIds.has(task.id));
    if (!newIds.length && count <= blockedCount(old)) continue;
    const body = newIds.length === 1 ? `#${newIds[0].id}`
      : tx(`${res.board} · Blocked tasks: ${count}`, `${res.board} · Tarefas bloqueadas: ${count}`);
    sendRadarAlert("blocked", member.profile, body, "wait");
  }

  // Live reports the completed task count for the board, not by profile.
  const done = (res.summary?.counts?.done ?? 0) - (previous.summary?.counts?.done ?? 0);
  if (done > 0 && res.summary && previous.summary) {
    const body = tx(`${res.board} · Tasks completed: ${done}`, `${res.board} · Tarefas concluídas: ${done}`);
    sendRadarAlert("done", null, body);
    if (res.summary.total_open === 0 && previous.summary.total_open > 0) {
      sendRadarAlert("allDone", null, res.board, "info");
    }
  }
}

function AlertSettings({ data }) {
  const prefs = useValue(alertPrefsAtom);
  const muted = prefs.mutedProfiles ?? [];
  const profiles = [...new Set([...muted, ...(data?.members ?? []).map((member) => member.profile)])]
    .filter(Boolean).sort();
  const [thresholdStatus, setThresholdStatus] = useState(null);
  const group = { border: "1px solid var(--ui-stroke-secondary)", borderRadius: 8, margin: 0, minWidth: 0, padding: "8px 12px" };
  const choices = { display: "flex", flexWrap: "wrap", columnGap: 20, rowGap: 4 };
  const checkLabel = { display: "inline-flex", alignItems: "center", minHeight: 26, gap: 6, overflowWrap: "anywhere" };
  const inputStyle = {
    font: "inherit", color: "inherit", background: "transparent", border: "1px solid var(--ui-stroke-secondary)",
    borderRadius: 5, padding: "4px 6px", maxWidth: "100%", boxSizing: "border-box",
  };
  const checkbox = (name, label, checked, onChange) => jsxs("label", {
    style: checkLabel,
    children: [jsx("input", { type: "checkbox", name, checked, onChange, style: { accentColor: "var(--ui-accent)" } }), label],
  }, name);
  const numberField = (name, label) => jsxs("label", {
    style: { display: "grid", gap: 4, flex: "1 1 145px", minWidth: 0 },
    children: [label, jsx("input", {
      name, type: "number", inputMode: "numeric", required: true, min: 1, max: Number.MAX_SAFE_INTEGER, step: 1,
      defaultValue: prefs[name], onChange: () => setThresholdStatus(null), style: { ...inputStyle, width: "100%" },
    })],
  });
  const submit = (event) => {
    event.preventDefault();
    const limits = {};
    for (const key of Object.keys(ALERT_LIMITS)) {
      const value = event.currentTarget.elements.namedItem(key).valueAsNumber;
      if (!validAlertLimit(value)) return; // Native constraint validation explains invalid input.
      limits[key] = value;
    }
    storeAlertPrefs(limits);
    setThresholdStatus("updated");
  };
  return jsxs("section", {
    "aria-label": tx("Alert preferences", "Preferências de alertas"),
    style: { display: "grid", gap: 12, fontSize: 13, color: "var(--ui-text-secondary)" },
    children: [
      jsxs("fieldset", { style: group, children: [
        jsx("legend", { children: tx("Notifications", "Notificações") }),
        jsx("div", { style: choices, children: Object.entries(ALERT_LABELS).map(([kind, label]) =>
          checkbox(kind, tx(...label), prefs.notifications?.[kind] !== false, (event) => {
            storeAlertPrefs({ notifications: { ...alertPrefsAtom.get().notifications, [kind]: event.currentTarget.checked } });
          })) }),
      ] }),
      jsx("form", { onSubmit: submit, children: jsxs("fieldset", { style: group, children: [
        jsx("legend", { children: tx("Alert thresholds", "Limites de alerta") }),
        jsxs("div", { style: choices, children: [
          numberField("stallSeconds", tx("Heartbeat timeout (seconds)", "Tempo sem sinal (segundos)")),
          numberField("totalTokens", tx("Total tokens", "Total de tokens")),
          numberField("contextTokens", tx("Context tokens", "Tokens de contexto")),
        ] }),
        jsxs("div", { style: { ...choices, alignItems: "center", marginTop: 8 }, children: [
          jsx("button", { type: "submit", style: { ...inputStyle, minHeight: 28, cursor: "pointer" },
            children: tx("Save thresholds", "Salvar limites") }),
          jsx("span", { role: "status", children: thresholdStatus ? tx("Thresholds updated", "Limites atualizados") : "" }),
        ] }),
      ] }) }),
      jsxs("fieldset", { style: group, children: [
        jsx("legend", { children: tx("Mute profiles", "Silenciar perfis") }),
        profiles.length ? jsx("div", { style: choices, children: profiles.map((profile) =>
          checkbox(`mute-${profile}`, profile, muted.includes(profile), (event) => {
            const current = new Set(alertPrefsAtom.get().mutedProfiles);
            if (event.currentTarget.checked) current.add(profile);
            else current.delete(profile);
            storeAlertPrefs({ mutedProfiles: [...current] });
          })) }) : jsx("p", { children: tx("No profiles on this board yet.", "Ainda não há perfis neste quadro.") }),
        jsx("p", { style: { margin: "6px 0 0" }, children: tx(
          "Muting a profile does not mute board-wide completion alerts.",
          "Silenciar um perfil não silencia os alertas de conclusão do quadro.") }),
      ] }),
    ],
  });
}
// END alerts

// BEGIN insights
// Historical activity and usage (shared by the full view and side pane).
const insightsPanel = { border: "1px solid var(--ui-stroke-secondary, currentColor)", borderRadius: 8, padding: 10, minWidth: 0 };
const insightsControls = { display: "flex", flexWrap: "wrap", gap: 8, alignItems: "end" };
const insightsControl = { maxWidth: "100%", minHeight: 28, padding: "2px 6px", color: "inherit", background: "var(--ui-bg-elevated, Canvas)", border: "1px solid var(--ui-stroke-secondary, currentColor)", borderRadius: 4 };
const insightsHeading = { fontSize: "1em", fontWeight: 600, margin: "0 0 6px" };
const insightsLine = { display: "flex", flexWrap: "wrap", gap: "2px 8px", padding: "4px 0", borderBottom: "1px solid var(--ui-stroke-secondary, transparent)" };
const insightsWrap = { overflowWrap: "anywhere" };
const insightsLocale = () => tx("en-US", "pt-BR");

function insightsLabel(text, control) {
  return jsxs("label", { style: { display: "grid", gap: 2, minWidth: 0, maxWidth: "100%" }, children: [text, control] });
}

function insightsEventLabel(kind) {
  switch (kind) {
    case "claimed": return tx("Claimed", "Assumida");
    case "started": return tx("Started", "Iniciada");
    case "completed": return tx("Completed", "Concluída");
    case "blocked": return tx("Blocked", "Bloqueada");
    case "unblocked": return tx("Unblocked", "Desbloqueada");
    case "created": return tx("Created", "Criada");
    case "updated": return tx("Updated", "Atualizada");
    case "reopened": return tx("Reopened", "Reaberta");
    case "failed": return tx("Failed", "Falhou");
    case "cancelled":
    case "canceled": return tx("Cancelled", "Cancelada");
    case "owner_admitted": return tx("Session linked", "Sessão vinculada");
    default: return kind || tx("Event", "Evento");
  }
}

function insightsDate(ts) {
  return Number.isFinite(ts) && Math.abs(ts) <= 8.64e12 ? new Date(ts * 1000) : null;
}

function insightsActivity(events, scope) {
  const newest = events.slice().sort((a, b) => b.ts - a.ts);
  const firstPage = 20;
  const time = new Intl.DateTimeFormat(insightsLocale(), { dateStyle: "short", timeStyle: "short" });
  const list = entries => jsx("ol", {
    style: { listStyle: "none", margin: 0, padding: 0 }, role: "list", children: entries.map(({ ts, profile, task_id, kind }, index) => {
      const date = insightsDate(ts);
      return jsxs("li", { style: { ...insightsLine, ...insightsWrap }, children: [
        jsx("time", { dateTime: date.toISOString(), children: time.format(date) }),
        jsx("strong", { children: insightsEventLabel(kind) }),
        profile && jsx("span", { children: profile }),
        task_id && jsx("code", { children: task_id }),
      ] }, index);
    }),
  });
  return jsxs("section", { style: insightsPanel, children: [
    jsx("h3", { style: insightsHeading, children: tx("Activity timeline", "Linha do tempo") }),
    newest.length ? list(newest.slice(0, firstPage)) : jsx("p", { children: tx("No activity for these filters.", "Nenhuma atividade para estes filtros.") }),
    newest.length > firstPage && jsxs("details", { children: [
      jsx("summary", { style: { paddingBlock: 5 }, children: tx("Older activity", "Atividades anteriores") }),
      list(newest.slice(firstPage)),
    ] }, scope),
  ] });
}

const insightsFormats = new Map();
function insightsFormat(value, kind, options) {
  const locale = insightsLocale();
  const key = `${locale}:${kind}`;
  if (!insightsFormats.has(key)) insightsFormats.set(key, new Intl.NumberFormat(locale, options));
  return insightsFormats.get(key).format(value);
}
const insightsNumber = value => insightsFormat(value, "count");
const insightsMoney = value => insightsFormat(value, "usd", { style: "currency", currency: "USD", currencyDisplay: "code", maximumFractionDigits: 6 });
const insightsSeconds = value => insightsFormat(value, "seconds", { style: "unit", unit: "second", unitDisplay: "short", maximumFractionDigits: 1 });
const insightsValidMetric = value => Number.isFinite(value) && value >= 0;
const insightsMetric = value => insightsValidMetric(value) ? value : 0;
const insightsUnavailable = () => tx("Unavailable", "Indisponível");

function insightsTotals() {
  return { sessions: 0, tokens: 0, cost: 0, priced: 0, calls: 0, cache: 0, duration: 0, timed: 0 };
}

function insightsAdd(total, row) {
  total.sessions++;
  total.tokens += insightsMetric(row.tokens);
  total.calls += insightsMetric(row.calls);
  total.cache += insightsMetric(row.cache);
  if (insightsValidMetric(row.cost)) {
    total.cost += row.cost;
    total.priced++;
  }
  if (insightsValidMetric(row.duration)) {
    total.duration += row.duration;
    total.timed++;
  }
  return total;
}

function insightsStats(total) {
  const fields = [
    [tx("Estimated cost", "Custo estimado"), total.priced ? insightsMoney(total.cost) : insightsUnavailable()],
    [tx("Sessions", "Sessões"), insightsNumber(total.sessions)],
    [tx("Tokens", "Tokens"), insightsNumber(total.tokens)],
    [tx("API calls", "Chamadas de API"), insightsNumber(total.calls)],
    [tx("Cached tokens", "Tokens em cache"), insightsNumber(total.cache)],
    [tx("Recorded duration", "Duração registrada"), total.timed ? insightsSeconds(total.duration) : insightsUnavailable()],
  ];
  if (total.priced < total.sessions) {
    fields.push([tx("Sessions without a cost estimate", "Sessões sem estimativa de custo"), insightsNumber(total.sessions - total.priced)]);
  }
  return jsx("dl", { style: { display: "flex", flexWrap: "wrap", gap: "4px 14px", margin: 0 }, children: fields.map(([label, value]) => jsxs("div", {
    style: insightsWrap,
    children: [jsx("dt", { children: label }), jsx("dd", { style: { margin: 0, fontWeight: 600 }, children: value })],
  }, label)) });
}

function insightsCompare(rows, field, title, unnamed) {
  const groups = new Map();
  for (const row of rows) {
    const key = row[field] || null;
    groups.set(key, insightsAdd(groups.get(key) || insightsTotals(), row));
  }
  const sorted = [...groups].sort(([a, left], [b, right]) => right.tokens - left.tokens || (a || unnamed).localeCompare(b || unnamed, insightsLocale()));
  return jsxs("section", { style: insightsPanel, children: [
    jsx("h3", { style: insightsHeading, children: title }),
    jsx("ul", { role: "list", style: { listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 6 }, children: sorted.map(([name, total]) => jsxs("li", {
      style: { borderTop: "1px solid var(--ui-stroke-secondary, transparent)", paddingTop: 4, ...insightsWrap },
      children: [jsx("h4", { style: { ...insightsHeading, marginBottom: 3 }, children: name || unnamed }), insightsStats(total)],
    }, name ? `name:${name}` : "unknown")) }),
  ] });
}

function insightsDaily(rows, at, days) {
  const dayMs = 86400000;
  const first = Math.floor((at - days * dayMs) / dayMs);
  const last = Math.floor(at / dayMs);
  const bins = Array.from({ length: last - first + 1 }, insightsTotals);
  for (const row of rows) {
    const day = Math.floor(row.ts / 86400) - first;
    if (bins[day]) insightsAdd(bins[day], row);
  }
  const maxTokens = Math.max(1, ...bins.map(bin => bin.tokens));
  const formatDate = new Intl.DateTimeFormat(insightsLocale(), { day: "numeric", month: "short", timeZone: "UTC" });
  return jsxs("section", { style: insightsPanel, children: [
    jsx("h3", { style: insightsHeading, children: tx("Daily usage (UTC)", "Uso diário (UTC)") }),
    jsx("p", { style: { margin: "0 0 6px" }, children: tx("Bars show tokens by session start date. The first and last dates may be partial days.", "As barras mostram tokens pela data de início da sessão. O primeiro e o último dia podem estar incompletos.") }),
    jsx("ol", { role: "list", style: { listStyle: "none", margin: 0, padding: 0 }, children: bins.map((bin, index) => {
      const date = new Date((first + index) * dayMs);
      const shortDate = date.toISOString().slice(0, 10);
      const cost = bin.priced ? insightsMoney(bin.cost) : insightsUnavailable();
      return jsxs("li", { style: { paddingBlock: 4 }, children: [
        jsxs("div", { style: { display: "flex", flexWrap: "wrap", gap: "2px 9px" }, children: [
          jsx("time", { dateTime: shortDate, style: { fontWeight: 600 }, children: formatDate.format(date) }),
          jsx("span", { children: `Tokens: ${insightsNumber(bin.tokens)}` }),
          jsx("span", { children: bin.sessions ? tx(`Estimated cost: ${cost}`, `Custo estimado: ${cost}`) : tx("No sessions", "Sem sessões") }),
        ] }),
        jsx("div", { "aria-hidden": true, style: { marginTop: 2, height: 4, borderRadius: 3, background: "var(--ui-stroke-secondary, transparent)" }, children:
          jsx("div", { style: { height: "100%", width: `${100 * bin.tokens / maxTokens}%`, background: "var(--ui-text-secondary, currentColor)", borderRadius: 3 } }),
        }),
      ] }, shortDate);
    }) }),
  ] }, "daily");
}

function insightsUsage(rows, at, days) {
  return [
    jsxs("section", { style: insightsPanel, children: [
      jsx("h3", { style: insightsHeading, children: tx("Usage summary", "Resumo de uso") }),
      rows.length ? insightsStats(rows.reduce(insightsAdd, insightsTotals())) : jsx("p", { children: tx("No usage for these filters.", "Nenhum uso para estes filtros.") }),
      jsx("p", { style: { margin: "6px 0 0" }, children: tx("Cost is an estimate, not a bill. Totals include only available estimates.", "O custo é uma estimativa, não uma fatura. Os totais incluem apenas as estimativas disponíveis.") }),
    ] }, "summary"),
    rows.length > 0 && insightsDaily(rows, at, days),
    rows.length > 0 && jsxs("div", { style: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 250px), 1fr))", gap: 8 }, children: [
      insightsCompare(rows, "model", tx("By model", "Por modelo"), tx("Unknown model", "Modelo desconhecido")),
      insightsCompare(rows, "profile", tx("By agent", "Por agente"), tx("Unknown agent", "Agente desconhecido")),
    ] }, "compare"),
  ];
}

function insightsCsvText(raw) {
  if (typeof raw !== "string") return "";
  // Detect formulas even after whitespace, invisible characters or wide variants.
  const prefix = /^[\s\p{Cc}\p{Cf}]*[=+\-@]/u.test(raw.normalize("NFKC")) || /^[\t\r\n]/.test(raw) ? "'" : "";
  const cell = raw.replace(/[\p{Cc}\p{Zl}\p{Zp}]+/gu, " ").replace(/"/g, '""');
  return `"${prefix}${cell}"`;
}

function insightsDownload(tab, rows, board, partial) {
  const usage = tab === "usage";
  const number = value => insightsValidMetric(value) ? String(value) : "";
  const header = "timestamp_utc,project,partial,agent,task_id," + (usage ? "model,tokens,estimated_cost_usd,api_calls,cached_tokens,duration_seconds" : "event");
  const lines = rows.slice().sort((a, b) => b.ts - a.ts).map(row => [
    insightsCsvText(insightsDate(row.ts).toISOString()), insightsCsvText(board), partial ? "1" : "0", insightsCsvText(row.profile), insightsCsvText(row.task_id),
    ...(usage ? [insightsCsvText(row.model), ...[row.tokens, row.cost, row.calls, row.cache, row.duration].map(number)] : [insightsCsvText(row.kind)]),
  ].join(","));
  const link = document.createElement("a");
  const url = URL.createObjectURL(new Blob(["\uFEFF", [header, ...lines].join("\r\n"), "\r\n"], { type: "text/csv;charset=utf-8" }));
  try {
    link.href = url;
    link.download = usage ? "radar-usage.csv" : "radar-activity.csv";
    link.hidden = true;
    document.body.appendChild(link);
    link.click();
  } finally {
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

function Insights({ tab, board, demo }) {
  const [days, setDays] = useState(7);
  const [refresh, setRefresh] = useState(0);
  const [request, setRequest] = useState(null);
  const [agentFilter, setAgentFilter] = useState(null);
  const [exportError, setExportError] = useState(null);
  const isDemo = demo != null;
  const query = JSON.stringify([board, days, refresh]);
  useEffect(() => {
    if (isDemo) {
      setRequest(null);
      return;
    }
    let active = true;
    const at = Date.now();
    setRequest({ query, at });
    async function load() {
      try {
        const res = await _ctx.rest(`/history?${board ? `board=${encodeURIComponent(board)}&` : ""}days=${days}`);
        if (!res?.ok || (board && res.board !== board) || !Array.isArray(res.events) || !Array.isArray(res.usage)) {
          throw new Error("Invalid history response");
        }
        if (active) setRequest({ query, at, data: res });
      } catch {
        if (active) setRequest({ query, at, error: true });
      }
    }
    load();
    return () => { active = false; };
  }, [query, isDemo]);
  const current = request?.query === query ? request : null;
  const data = isDemo ? demo : current?.data;
  const at = isDemo ? Date.now() : current?.at;
  const inWindow = row => row && insightsDate(row.ts) && (!isDemo || (row.ts >= at / 1000 - days * 86400 && row.ts <= at / 1000));
  const events = (data?.events || []).filter(inWindow);
  const usage = (data?.usage || []).filter(inWindow);
  const agents = [...new Set([...events, ...usage].map(row => row.profile).filter(Boolean))].sort((a, b) => a.localeCompare(b, insightsLocale()));
  const agent = agentFilter?.board === board && agents.includes(agentFilter.profile) ? agentFilter.profile : "";
  const rows = tab === "usage" ? usage : events;
  const filtered = agent ? rows.filter(row => row.profile === agent) : rows;
  const exportKey = JSON.stringify([query, tab, agent, isDemo]);
  const agentLabel = tx("Agent", "Agente");
  const periodLabel = tx("Period", "Período");
  const error = !isDemo && current?.error;
  const status = error ? tx("Unable to load history. Select Refresh to try again.", "Não foi possível carregar o histórico. Selecione Atualizar para tentar novamente.")
    : !data ? tx("Loading history…", "Carregando histórico…")
    : data.partial ? tx("Partial history: some records may be missing.", "Histórico parcial: alguns registros podem estar ausentes.") : "";

  return jsxs("div", { style: { display: "grid", gap: 8, fontSize: "0.8rem", minWidth: 0 }, children: [
    jsxs("div", { style: insightsControls, children: [
      insightsLabel(periodLabel, jsx("select", {
        "aria-label": periodLabel, style: insightsControl, value: days,
        onChange: e => setDays(Number(e.target.value)),
        children: [1, 7, 14, 30].map(n => jsx("option", { value: n, children: n === 1 ? tx("Last 24 hours", "Últimas 24 horas") : tx(`Last ${n} days`, `Últimos ${n} dias`) }, n)),
      })),
      insightsLabel(agentLabel, jsxs("select", {
        "aria-label": agentLabel, style: insightsControl, value: agent, disabled: !data,
        onChange: e => setAgentFilter({ board, profile: e.target.value }),
        children: [jsx("option", { value: "", children: tx("All agents", "Todos os agentes") }), ...agents.map(profile => jsx("option", { value: profile, children: profile }, profile))],
      })),
      !isDemo && jsx("button", { type: "button", style: insightsControl, onClick: () => setRefresh(n => n + 1), children: tx("Refresh", "Atualizar") }),
      jsx("button", { type: "button", style: insightsControl, disabled: !filtered.length, onClick: () => {
        try {
          insightsDownload(tab, filtered, board || data?.board, data?.partial);
          setExportError(null);
        } catch {
          setExportError(exportKey);
        }
      }, children: tx("Export CSV", "Exportar CSV") }),
    ] }),
    jsxs("div", { style: insightsWrap, children: [tx("Project: ", "Projeto: "), jsx("strong", { children: board || data?.board || tx("Default board", "Quadro padrão") })] }),
    jsxs("div", { role: "status", children: [status, exportError === exportKey && jsx("div", { children: tx("Unable to export CSV. Select Export CSV to try again.", "Não foi possível exportar o CSV. Selecione Exportar CSV para tentar novamente.") })] }),
    data && tab === "activity" && insightsActivity(filtered, exportKey),
    data && tab === "usage" && insightsUsage(filtered, at, days),
  ] });
}
// END insights

export default {
  id: ID,
  name: "Team Radar",
  defaultEnabled: true,
  register(ctx) {
    _ctx = ctx;
    initAlerts(ctx);
    let disposeLocaleWatch = null;
    try {
      if (ctx.i18n && typeof ctx.i18n.register === "function") {
        ctx.i18n.register(REGISTERED_I18N_BUNDLES);
      }
      if (ctx.i18n && typeof ctx.i18n.onLocaleChange === "function") {
        disposeLocaleWatch = ctx.i18n.onLocaleChange(() => {
          appLocaleTickAtom.set(appLocaleTickAtom.get() + 1);
        });
      }
    } catch { /* noop */ }
    localeOverrideAtom.set(readStoredLocale(ctx));
    dockModeAtom.set(readStoredDockMode(ctx));
    try { allBoardsAtom.set(ctx.storage?.get("allActiveBoards", false) === true); }
    catch { allBoardsAtom.set(false); }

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
