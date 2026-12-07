(function () {
  "use strict";
  const SDK = window.__HERMES_PLUGIN_SDK__;
  if (!SDK || !window.__HERMES_PLUGINS__) return;

  const React = SDK.React;
  const h = React.createElement;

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

  function fmtTime(ts) {
    if (!ts) return "?";
    try {
      return new Date(ts * 1000).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
    } catch (e) {
      return "?";
    }
  }

  function TeamRadarPage() {
    const [board, setBoard] = React.useState("");
    const [data, setData] = React.useState(null);
    const [loading, setLoading] = React.useState(true);
    const [error, setError] = React.useState(null);
    const [autoRefresh, setAutoRefresh] = React.useState(true);

    const fetchLive = React.useCallback(function (targetBoard) {
      const q = targetBoard ? "?board=" + encodeURIComponent(targetBoard) : "";
      fetch("/api/plugins/hermes-team-radar/live" + q, { credentials: "same-origin" })
        .then(function (r) {
          if (!r.ok) throw new Error("HTTP " + r.status);
          return r.json();
        })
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

    React.useEffect(function () {
      if (!autoRefresh) return undefined;
      const id = setInterval(function () { fetchLive(board); }, 3000);
      return function () { clearInterval(id); };
    }, [autoRefresh, board, fetchLive]);

    const boards = (data && data.boards) || [];
    const summary = (data && data.summary) || { counts: {}, active_workers: 0, fallback_count: 0 };
    const counts = summary.counts || {};
    const flows = (data && data.active_flows) || [];
    const members = (data && data.members) || [];
    const alerts = (data && data.fallback_alerts) || [];

    return h("div", { className: "tr-root" },
      h("header", { className: "tr-header" },
        h("div", null,
          h("h1", { className: "tr-title" }, "Team Radar"),
          h("p", { className: "tr-sub" },
            data && data.collected_at
              ? "Atualizado às " + fmtTime(data.collected_at) + (autoRefresh ? " · auto (3s)" : " · pausado")
              : "Carregando telemetria read-only..."
          )
        ),
        h("div", { className: "tr-controls" },
          boards.length > 0 && h("select", {
            className: "tr-select",
            value: board || (data && data.board) || "",
            onChange: function (e) { setBoard(e.target.value); }
          }, boards.map(function (b) {
            return h("option", { key: b.slug, value: b.slug }, b.slug + (b.is_current ? " (atual)" : ""));
          })),
          h("button", {
            className: "tr-btn " + (autoRefresh ? "tr-btn-active" : ""),
            onClick: function () { setAutoRefresh(!autoRefresh); },
            type: "button"
          }, autoRefresh ? "Ao vivo: ON" : "Ao vivo: OFF"),
          h("button", {
            className: "tr-btn",
            onClick: function () { fetchLive(board); },
            type: "button"
          }, "Atualizar")
        )
      ),

      error && h("div", { className: "tr-alert tr-alert-err" }, "Erro: " + error),
      loading && !data && h("div", { className: "tr-empty" }, "Carregando dados do board..."),

      data && !data.ok && h("div", { className: "tr-alert tr-alert-warn" }, data.error || "Board não encontrado"),

      data && data.ok && h("div", { className: "tr-kpis" },
        h("div", { className: "tr-kpi tr-kpi-live" }, h("span", { className: "tr-kpi-n" }, summary.active_workers || 0), h("span", { className: "tr-kpi-l" }, "Trabalhando agora")),
        h("div", { className: "tr-kpi" }, h("span", { className: "tr-kpi-n" }, counts.ready || 0), h("span", { className: "tr-kpi-l" }, "Ready")),
        h("div", { className: "tr-kpi" }, h("span", { className: "tr-kpi-n" }, counts.todo || 0), h("span", { className: "tr-kpi-l" }, "Todo")),
        h("div", { className: "tr-kpi tr-kpi-warn" }, h("span", { className: "tr-kpi-n" }, counts.blocked || 0), h("span", { className: "tr-kpi-l" }, "Blocked")),
        h("div", { className: "tr-kpi" }, h("span", { className: "tr-kpi-n" }, counts.done || 0), h("span", { className: "tr-kpi-l" }, "Done")),
        h("div", { className: "tr-kpi " + ((summary.fallback_count || 0) > 0 ? "tr-kpi-fb" : "") }, h("span", { className: "tr-kpi-n" }, summary.fallback_count || 0), h("span", { className: "tr-kpi-l" }, "Fallbacks (24h)"))
      ),

      data && data.ok && h("section", { className: "tr-section" },
        h("h2", { className: "tr-h2" }, "Fluxo ao vivo (Agente → Task → Modelo Real → Ferramentas)"),
        flows.length === 0
          ? h("div", { className: "tr-empty" }, "Nenhum agente executando task neste momento.")
          : h("div", { className: "tr-flows" }, flows.map(function (f) {
              const isFb = f.model_status === "fallback";
              const isOv = f.model_status === "override";
              const tools = (f.recent_tools || []).slice().reverse();
              return h("div", { key: f.task_id, className: "tr-flow-card " + (isFb ? "tr-flow-fb" : "") },
                h("div", { className: "tr-flow-row" },
                  h("div", { className: "tr-node tr-node-agent" },
                    h("div", { className: "tr-node-tag" }, "AGENTE"),
                    h("div", { className: "tr-node-main" }, f.profile),
                    h("div", { className: "tr-node-meta" }, (f.worker_pid ? "pid " + f.worker_pid : "sem pid") + (f.pid_alive === false ? " (MORTO)" : ""))
                  ),
                  h("div", { className: "tr-arrow" }, "→"),
                  h("div", { className: "tr-node tr-node-task" },
                    h("div", { className: "tr-node-tag" }, f.task_id + " · " + fmtDuration(f.elapsed_seconds)),
                    h("div", { className: "tr-node-main" }, f.task_title),
                    h("div", { className: "tr-node-meta" }, f.heartbeat_age_seconds != null ? "heartbeat há " + fmtDuration(f.heartbeat_age_seconds) : "sem heartbeat")
                  ),
                  h("div", { className: "tr-arrow" }, "→"),
                  h("div", { className: "tr-node " + (isFb ? "tr-node-fb" : (isOv ? "tr-node-ov" : "tr-node-model")) },
                    h("div", { className: "tr-node-tag" }, isFb ? "FALLBACK ATIVO" : (isOv ? "MODELO OVERRIDE" : "MODELO PRIMÁRIO")),
                    h("div", { className: "tr-node-main" }, f.actual_model || f.configured_model || "?"),
                    h("div", { className: "tr-node-meta" }, isFb ? "esperado: " + (f.model_override || f.configured_model || "?") : (f.actual_provider || f.configured_provider || ""))
                  ),
                  h("div", { className: "tr-arrow" }, "→"),
                  h("div", { className: "tr-node tr-node-tools" },
                    h("div", { className: "tr-node-tag" }, "FERRAMENTAS (" + (f.tool_call_count || 0) + ")"),
                    h("div", { className: "tr-tool-pills" },
                      tools.length > 0
                        ? tools.map(function (t, idx) {
                            return h("span", { key: idx, className: "tr-pill" }, t.name);
                          })
                        : h("span", { className: "tr-node-meta" }, "aguardando tool calls...")
                    )
                  )
                ),
                f.subagents && f.subagents.length > 0 && h("div", { className: "tr-subagents" },
                  h("span", { className: "tr-sub-label" }, "Subagentes:"),
                  f.subagents.map(function (sub) {
                    return h("span", { key: sub.session_id, className: "tr-sub-chip " + (sub.active ? "tr-sub-active" : "") },
                      (sub.active ? "● " : "○ ") + (sub.model || "?") + " (" + sub.tool_call_count + " tools)"
                    );
                  })
                )
              );
            }))
      ),

      data && data.ok && h("section", { className: "tr-section" },
        h("h2", { className: "tr-h2" }, "Membros da equipe (" + members.length + ")"),
        h("div", { className: "tr-grid" }, members.map(function (m) {
          const auxKeys = Object.keys(m.auxiliary || {});
          return h("div", { key: m.profile, className: "tr-member tr-state-" + m.state },
            h("div", { className: "tr-member-top" },
              h("strong", null, m.profile),
              h("span", { className: "tr-badge tr-badge-" + m.state }, m.state)
            ),
            h("div", { className: "tr-member-line" }, "Primário: ", h("code", null, m.configured_model || "?")),
            auxKeys.length > 0 && h("div", { className: "tr-member-line" },
              "Auxiliares: ",
              auxKeys.map(function (k) { return k + "=" + (m.auxiliary[k].model || "?"); }).join(", ")
            ),
            h("div", { className: "tr-member-counts" },
              "run " + m.counts.running + " · ready " + m.counts.ready + " · todo " + m.counts.todo + " · blocked " + m.counts.blocked
            )
          );
        }))
      ),

      alerts.length > 0 && h("section", { className: "tr-section" },
        h("h2", { className: "tr-h2" }, "Alertas de fallback (últimas 24h)"),
        h("div", { className: "tr-alerts-list" }, alerts.map(function (a, i) {
          return h("div", { key: i, className: "tr-alert-item" },
            h("span", { className: "tr-badge " + (a.live ? "tr-badge-fb" : "tr-badge-idle") }, a.live ? "AO VIVO" : fmtTime(a.when)),
            h("strong", null, a.profile + (a.task_id ? " (" + a.task_id + ")" : "")),
            h("span", null, (a.expected_model || "?") + " → " + (a.actual_model || "?"))
          );
        }))
      )
    );
  }

  window.__HERMES_PLUGINS__.register("hermes-team-radar", TeamRadarPage);
})();
