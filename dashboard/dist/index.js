(function () {
  "use strict";
  const SDK = window.__HERMES_PLUGIN_SDK__;
  if (!SDK || !window.__HERMES_PLUGINS__) return;

  const React = SDK.React;
  const h = React.createElement;

  const LOCALE_STORAGE_KEY = "hermes-team-radar:locale";

  const I18N = {
    en: {
      board: "Board", running: "Running", failure: "Unable to load data. Check the server connection.",
      states: { working: "Working", ready: "Ready", idle: "Idle", blocked: "Blocked" },
      title: "Team Radar",
      updatedAt: function (t, seconds) {
        return "Updated at " + t + (seconds ? " · auto (" + seconds + "s)" : " · paused");
      },
      loadingTelemetry: "Loading read-only telemetry...",
      currentSuffix: " (current)",
      liveOn: "Live: ON",
      liveOff: "Live: OFF",
      refresh: "Refresh",
      errorPrefix: "Error: ",
      loadingBoard: "Loading board data...",
      boardNotFound: "Board not found",
      kpiWorking: "Working now",
      kpiReady: "Ready",
      kpiTodo: "Todo",
      kpiBlocked: "Blocked",
      kpiDone: "Done",
      kpiFallbacks: "Fallbacks (24h)",
      liveFlowTitle: "Live flow (Agent → Task → Actual Model → Tools)",
      noActiveAgents: "No agents running tasks right now.",
      nodeAgent: "AGENT",
      noPid: "no pid",
      deadSuffix: " (DEAD)",
      heartbeatAgo: function (d) { return "heartbeat " + d + " ago"; },
      noHeartbeat: "no heartbeat",
      nodeFallback: "ACTIVE FALLBACK",
      nodeOverride: "OVERRIDE MODEL",
      nodePrimary: "PRIMARY MODEL",
      expectedPrefix: "expected: ",
      nodeTools: function (n) { return "TOOLS (" + n + ")"; },
      waitingTools: "waiting for tool calls...",
      subagentsLabel: "Subagents:",
      membersTitle: function (n) { return "Team members (" + n + ")"; },
      primaryLabel: "Primary: ",
      auxiliaryLabel: "Auxiliary: ",
      fallbackAlertsTitle: "Fallback alerts (last 24h)",
      liveBadge: "LIVE",
      localeToggleTitle: "Switch language (EN / PT)",
    },
    pt: {
      title: "Team Radar",
      board: "Quadro", running: "Em execução", failure: "Não foi possível carregar os dados. Verifique a conexão com o servidor.",
      states: { working: "Em execução", ready: "Pronto", idle: "Ocioso", blocked: "Bloqueado" },
      updatedAt: function (t, seconds) {
        return "Atualizado às " + t + (seconds ? " · auto (" + seconds + "s)" : " · pausado");
      },
      loadingTelemetry: "Carregando telemetria em modo somente leitura...",
      currentSuffix: " (atual)",
      liveOn: "Ao vivo: ligado",
      liveOff: "Ao vivo: desligado",
      refresh: "Atualizar",
      errorPrefix: "Erro: ",
      loadingBoard: "Carregando dados do quadro...",
      boardNotFound: "Quadro não encontrado",
      kpiWorking: "Trabalhando agora",
      kpiReady: "Prontas",
      kpiTodo: "A fazer",
      kpiBlocked: "Bloqueadas",
      kpiDone: "Concluídas",
      kpiFallbacks: "Trocas de modelo (24h)",
      liveFlowTitle: "Fluxo ao vivo (Agente → Tarefa → Modelo Real → Ferramentas)",
      noActiveAgents: "Nenhum agente executando tarefas neste momento.",
      nodeAgent: "AGENTE",
      noPid: "sem pid",
      deadSuffix: " (MORTO)",
      heartbeatAgo: function (d) { return "último sinal há " + d; },
      noHeartbeat: "sem sinal de atividade",
      nodeFallback: "TROCA DE MODELO ATIVA",
      nodeOverride: "MODELO DA TAREFA",
      nodePrimary: "MODELO PRIMÁRIO",
      expectedPrefix: "esperado: ",
      nodeTools: function (n) { return "FERRAMENTAS (" + n + ")"; },
      waitingTools: "aguardando chamadas de ferramentas...",
      subagentsLabel: "Subagentes:",
      membersTitle: function (n) { return "Membros da equipe (" + n + ")"; },
      primaryLabel: "Primário: ",
      auxiliaryLabel: "Auxiliares: ",
      fallbackAlertsTitle: "Alertas de troca de modelo (últimas 24h)",
      liveBadge: "AO VIVO",
      localeToggleTitle: "Alternar idioma (EN / PT)",
    },
  };

  function normalizeLocale(raw) {
    if (typeof raw === "string" && raw.toLowerCase().indexOf("pt") === 0) {
      return "pt";
    }
    return "en";
  }

  function readStoredLocale() {
    try {
      const v = window.localStorage.getItem(LOCALE_STORAGE_KEY);
      if (v === "en" || v === "pt") return v;
    } catch (e) {
      // ignore storage errors
    }
    return null;
  }

  function fmtDuration(sec) {
    if (sec == null) return "?";
    const s = Math.max(0, Math.floor(sec));
    if (s < 60) return s + "s";
    const m = Math.floor(s / 60);
    const rem = s % 60;
    if (m < 60) return m + "m " + (rem < 10 ? "0" : "") + rem + "s";
    const hr = Math.floor(m / 60);
    return hr + "h " + (m % 60) + "m";
  }

  function fmtTime(ts, locale) {
    if (!ts) return "?";
    try {
      return new Date(ts * 1000).toLocaleTimeString(locale === "pt" ? "pt-BR" : "en-US", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
    } catch (e) {
      return "?";
    }
  }

  function fetchLiveJson(url) {
    if (typeof SDK.fetchJSON === "function") {
      return SDK.fetchJSON(url);
    }
    if (typeof SDK.authedFetch === "function") {
      return SDK.authedFetch(url).then(function (r) {
        if (!r.ok) throw new Error("HTTP " + r.status);
        return r.json();
      });
    }
    return Promise.reject(new Error("Hermes Plugin SDK fetch helper unavailable"));
  }

  function TeamRadarPage() {
    const hostI18n = typeof SDK.useI18n === "function" ? SDK.useI18n() : null;
    const hostLocale = hostI18n && hostI18n.locale ? normalizeLocale(hostI18n.locale) : "en";
    const [localeOverride, setLocaleOverride] = React.useState(readStoredLocale);
    const locale = localeOverride || hostLocale;
    const t = I18N[locale] || I18N.en;

    const [board, setBoard] = React.useState("");
    const [data, setData] = React.useState(null);
    const [loading, setLoading] = React.useState(true);
    const [error, setError] = React.useState(null);
    const [autoRefresh, setAutoRefresh] = React.useState(true);

    const toggleLocale = React.useCallback(function () {
      const next = locale === "pt" ? "en" : "pt";
      setLocaleOverride(next);
      try {
        window.localStorage.setItem(LOCALE_STORAGE_KEY, next);
      } catch (e) {
        // ignore storage errors
      }
    }, [locale]);

    const fetchLive = React.useCallback(function (targetBoard) {
      const q = targetBoard ? "?board=" + encodeURIComponent(targetBoard) : "";
      fetchLiveJson("/api/plugins/hermes-team-radar/live" + q)
        .then(function (json) {
          setData(json);
          setError(null);
          setLoading(false);
          if (!targetBoard && json && json.board) {
            setBoard(json.board);
          }
        })
        .catch(function (err) {
          setError(String(err && err.message ? err.message : err));
          setLoading(false);
        });
    }, []);

    React.useEffect(function () {
      fetchLive(board);
    }, [board, fetchLive]);

    const liveCounts = (data && data.summary && data.summary.counts) || {};
    const working = !data || Boolean(error) || (data.active_flows || []).length > 0 || liveCounts.running > 0;
    const refreshSeconds = working ? 5 : 15;

    React.useEffect(function () {
      if (!autoRefresh) return undefined;
      const refresh = function () {
        if (document.visibilityState !== "hidden") fetchLive(board);
      };
      const id = setInterval(refresh, refreshSeconds * 1000);
      document.addEventListener("visibilitychange", refresh);
      return function () {
        clearInterval(id);
        document.removeEventListener("visibilitychange", refresh);
      };
    }, [autoRefresh, board, fetchLive, refreshSeconds]);

    const boards = (data && data.boards) || [];
    const summary = (data && data.summary) || { counts: {}, active_workers: 0, fallback_count: 0 };
    const counts = summary.counts || {};
    const flows = (data && data.active_flows) || [];
    const members = (data && data.members) || [];
    const alerts = (data && data.fallback_alerts) || [];

    return h("div", { className: "tr-root" },
      h("header", { className: "tr-header" },
        h("div", null,
          h("h1", { className: "tr-title" }, t.title),
          h("p", { className: "tr-sub" },
            data && data.collected_at
              ? t.updatedAt(fmtTime(data.collected_at, locale), autoRefresh && refreshSeconds)
              : t.loadingTelemetry
          )
        ),
        h("div", { className: "tr-controls" },
          boards.length > 0 && h("select", {
            className: "tr-select", "aria-label": t.board,
            value: board || (data && data.board) || "",
            onChange: function (e) { setBoard(e.target.value); }
          }, boards.map(function (b) {
            return h("option", { key: b.slug, value: b.slug }, b.slug + (b.is_current ? t.currentSuffix : ""));
          })),
          h("button", {
            className: "tr-btn",
            onClick: toggleLocale,
            title: t.localeToggleTitle,
            type: "button"
          }, locale.toUpperCase()),
          h("button", {
            className: "tr-btn " + (autoRefresh ? "tr-btn-active" : ""),
            onClick: function () { setAutoRefresh(!autoRefresh); },
            type: "button"
          }, autoRefresh ? t.liveOn : t.liveOff),
          h("button", {
            className: "tr-btn",
            onClick: function () { fetchLive(board); },
            type: "button"
          }, t.refresh)
        )
      ),

      error && h("div", { className: "tr-alert tr-alert-err" }, t.errorPrefix + t.failure),
      loading && !data && h("div", { className: "tr-empty" }, t.loadingBoard),

      data && !data.ok && h("div", { className: "tr-alert tr-alert-warn" }, t.boardNotFound),

      data && data.ok && h("div", { className: "tr-kpis" },
        h("div", { className: "tr-kpi tr-kpi-live" }, h("span", { className: "tr-kpi-n" }, summary.active_workers || 0), h("span", { className: "tr-kpi-l" }, t.kpiWorking)),
        h("div", { className: "tr-kpi" }, h("span", { className: "tr-kpi-n" }, counts.ready || 0), h("span", { className: "tr-kpi-l" }, t.kpiReady)),
        h("div", { className: "tr-kpi" }, h("span", { className: "tr-kpi-n" }, counts.todo || 0), h("span", { className: "tr-kpi-l" }, t.kpiTodo)),
        h("div", { className: "tr-kpi tr-kpi-warn" }, h("span", { className: "tr-kpi-n" }, counts.blocked || 0), h("span", { className: "tr-kpi-l" }, t.kpiBlocked)),
        h("div", { className: "tr-kpi" }, h("span", { className: "tr-kpi-n" }, counts.done || 0), h("span", { className: "tr-kpi-l" }, t.kpiDone)),
        h("div", { className: "tr-kpi " + ((summary.fallback_count || 0) > 0 ? "tr-kpi-fb" : "") }, h("span", { className: "tr-kpi-n" }, summary.fallback_count || 0), h("span", { className: "tr-kpi-l" }, t.kpiFallbacks))
      ),

      data && data.ok && h("section", { className: "tr-section" },
        h("h2", { className: "tr-h2" }, t.liveFlowTitle),
        flows.length === 0
          ? h("div", { className: "tr-empty" }, t.noActiveAgents)
          : h("div", { className: "tr-flows" }, flows.map(function (f) {
              const isFb = f.model_status === "fallback";
              const isOv = f.model_status === "override";
              const tools = (f.recent_tools || []).slice().reverse();
              return h("div", { key: f.task_id, className: "tr-flow-card " + (isFb ? "tr-flow-fb" : "") },
                h("div", { className: "tr-flow-row" },
                  h("div", { className: "tr-node tr-node-agent" },
                    h("div", { className: "tr-node-tag" }, t.nodeAgent),
                    h("div", { className: "tr-node-main" }, f.profile),
                    h("div", { className: "tr-node-meta" }, (f.worker_pid ? "pid " + f.worker_pid : t.noPid) + (f.pid_alive === false ? t.deadSuffix : ""))
                  ),
                  h("div", { className: "tr-arrow" }, "→"),
                  h("div", { className: "tr-node tr-node-task" },
                    h("div", { className: "tr-node-tag" }, f.task_id + " · " + fmtDuration(f.elapsed_seconds)),
                    h("div", { className: "tr-node-main" }, f.task_title),
                    h("div", { className: "tr-node-meta" }, f.heartbeat_age_seconds != null ? t.heartbeatAgo(fmtDuration(f.heartbeat_age_seconds)) : t.noHeartbeat)
                  ),
                  h("div", { className: "tr-arrow" }, "→"),
                  h("div", { className: "tr-node " + (isFb ? "tr-node-fb" : (isOv ? "tr-node-ov" : "tr-node-model")) },
                    h("div", { className: "tr-node-tag" }, isFb ? t.nodeFallback : (isOv ? t.nodeOverride : t.nodePrimary)),
                    h("div", { className: "tr-node-main" }, f.actual_model || f.configured_model || "?"),
                    h("div", { className: "tr-node-meta" }, isFb ? t.expectedPrefix + (f.model_override || f.configured_model || "?") : (f.actual_provider || f.configured_provider || ""))
                  ),
                  h("div", { className: "tr-arrow" }, "→"),
                  h("div", { className: "tr-node tr-node-tools" },
                    h("div", { className: "tr-node-tag" }, t.nodeTools(f.tool_call_count || 0)),
                    h("div", { className: "tr-tool-pills" },
                      tools.length > 0
                        ? tools.map(function (tItem, idx) {
                            return h("span", { key: idx, className: "tr-pill" }, tItem.name);
                          })
                        : h("span", { className: "tr-node-meta" }, t.waitingTools)
                    )
                  )
                ),
                f.subagents && f.subagents.length > 0 && h("div", { className: "tr-subagents" },
                  h("span", { className: "tr-sub-label" }, t.subagentsLabel),
                  f.subagents.map(function (sub) {
                    return h("span", { key: sub.session_id, className: "tr-sub-chip " + (sub.active ? "tr-sub-active" : "") },
                      (sub.active ? "● " : "○ ") + (sub.model || "?") + " (" + sub.tool_call_count + (locale === "pt" ? " chamadas)" : " tools)")
                    );
                  })
                )
              );
            }))
      ),

      data && data.ok && h("section", { className: "tr-section" },
        h("h2", { className: "tr-h2" }, t.membersTitle(members.length)),
        h("div", { className: "tr-grid" }, members.map(function (m) {
          const auxKeys = Object.keys(m.auxiliary || {});
          return h("div", { key: m.profile, className: "tr-member tr-state-" + m.state },
            h("div", { className: "tr-member-top" },
              h("strong", null, m.profile),
              h("span", { className: "tr-badge tr-badge-" + m.state }, t.states[m.state] || "—")
            ),
            h("div", { className: "tr-member-line" }, t.primaryLabel, h("code", null, m.configured_model || "?")),
            auxKeys.length > 0 && h("div", { className: "tr-member-line" },
              t.auxiliaryLabel,
              auxKeys.map(function (k) { return k + "=" + (m.auxiliary[k].model || "?"); }).join(", ")
            ),
            h("div", { className: "tr-member-counts" },
              t.running + " " + m.counts.running + " · " + t.kpiReady + " " + m.counts.ready + " · " + t.kpiTodo + " " + m.counts.todo + " · " + t.kpiBlocked + " " + m.counts.blocked
            )
          );
        }))
      ),

      alerts.length > 0 && h("section", { className: "tr-section" },
        h("h2", { className: "tr-h2" }, t.fallbackAlertsTitle),
        h("div", { className: "tr-alerts-list" }, alerts.map(function (a, i) {
          return h("div", { key: i, className: "tr-alert-item" },
            h("span", { className: "tr-badge " + (a.live ? "tr-badge-fb" : "tr-badge-idle") }, a.live ? t.liveBadge : fmtTime(a.when, locale)),
            h("strong", null, a.profile + (a.task_id ? " (" + a.task_id + ")" : "")),
            h("span", null, (a.expected_model || "?") + " → " + (a.actual_model || "?"))
          );
        }))
      )
    );
  }

  window.__HERMES_PLUGINS__.register("hermes-team-radar", TeamRadarPage);
})();
