// Canned herdr CLI JSON outputs for test/herdr.test.ts, shaped after the
// herdr socket API's `result`-nested envelopes (the same nesting
// hermes-conductor parses in src/mux/backends/herdr.ts). Fixtures are TS
// modules on purpose: the mktemp-compile `npm test` pattern cannot read files
// relative to the compiled tests, so fixtures ship as code.

export const paneList = {
  result: {
    panes: [
      { pane_id: "1-1", label: "conductor", focused: false, agent_status: "working" },
      { pane_id: "1-2", label: "tide-lane", focused: true, agent_status: "idle" },
      { pane_id: "2-1", label: "logs", focused: false, agent_status: "unknown" },
    ],
  },
}

/** The same workspace after a herdr restart — "tide-lane" now has a DIFFERENT id. */
export const paneListCompacted = {
  result: {
    panes: [{ pane_id: "1-1", label: "tide-lane", focused: true, agent_status: "idle" }],
  },
}

/** Forward-compat shape: a bare array instead of a result envelope. */
export const paneListBareArray = [{ pane_id: "3-1", label: "solo" }]

/**
 * Verbatim shape of `herdr pane list` on herdr 0.7.4 (EP137 live smoke,
 * 2026-07-16): "w<N>:p<M>" pane ids, an `id` alongside `result`, a `type`
 * inside `result`, `label` only present after `pane rename`, and
 * terminal_title/terminal_title_stripped instead of `title`.
 */
export const paneListLive074 = {
  id: "cli:pane:list",
  result: {
    panes: [
      {
        agent: "claude",
        agent_status: "working",
        cwd: "/usr/local/src/mightyeagle.wt/486-tide-herdr-multiplexer",
        focused: true,
        pane_id: "w1:p1",
        revision: 3,
        tab_id: "w1:t1",
        terminal_id: "term_656bdd644d89e1",
        terminal_title: "⠂ Execute herdr-smoke lane mission from episode 137",
        terminal_title_stripped: "Execute herdr-smoke lane mission from episode 137",
        workspace_id: "w1",
      },
      {
        agent_status: "unknown",
        cwd: "/usr/local/src/mightyeagle.wt/486-tide-herdr-multiplexer",
        focused: false,
        label: "ep137-smoke-target",
        pane_id: "w1:p3",
        revision: 1,
        tab_id: "w1:t1",
        terminal_id: "term_656bde8e11c1c3",
        terminal_title: "mia@eury: /usr/local/src/mightyeagle.wt/486-tide-herdr-multiplexer",
        terminal_title_stripped: "mia@eury: /usr/local/src/mightyeagle.wt/486-tide-herdr-multiplexer",
        workspace_id: "w1",
      },
    ],
    type: "pane_list",
  },
}

/**
 * Adversarial label inventory (EP152 wave-2 W2): "deploy-lane" appears in TWO
 * workspaces (first-match steering would be order-dependent), and "café-lane"
 * is stored NFD-decomposed (e + U+0301) the way some terminals emit it.
 */
export const paneListDuplicates = {
  result: {
    panes: [
      { pane_id: "w1:p2", label: "deploy-lane", workspace_id: "w1" },
      { pane_id: "w3:p5", label: "deploy-lane", workspace_id: "w3" },
      { pane_id: "w2:p4", label: "cafe\u0301-lane", workspace_id: "w2" },
    ],
    type: "pane_list",
  },
}

export const workspaceList = {
  result: { workspaces: [{ workspace_id: "1", label: "mightyeagle" }] },
}

export const tabList = {
  result: { tabs: [{ tab_id: "1:1", label: "main" }] },
}

export const waitOutput = {
  id: "cli:wait:output",
  result: { pane_id: "w1:p2", type: "output_matched", matched_line: "ready on port 3000" },
}

/**
 * Verbatim hit shape of `herdr wait agent-status` on herdr 0.7.4 (EP137 live
 * smoke): an EVENT envelope, NOT a result envelope.
 */
export const waitAgentStatus = {
  event: "pane.agent_status_changed",
  data: { pane_id: "w1:p2", workspace_id: "w1", agent_status: "done" },
}

/** Two panes sharing a label — resolution must refuse to guess. */
export const paneListDuplicateLabels = {
  id: "cli:pane:list",
  result: {
    panes: [
      { pane_id: "w1:p1", label: "build", agent_status: "working" },
      { pane_id: "w1:p2", label: "build", agent_status: "idle" },
    ],
    type: "pane_list",
  },
}

/**
 * An EARLIER pane whose `title` coincides with the label of a LATER explicitly
 * renamed pane — the rename must win.
 */
export const paneListTitleShadowsLabel = {
  id: "cli:pane:list",
  result: {
    panes: [
      { pane_id: "w1:p1", title: "deploy", agent_status: "working" },
      { pane_id: "w1:p2", label: "deploy", agent_status: "idle" },
    ],
    type: "pane_list",
  },
}

export const paneReadText = "line one\nline two\nline three\n"

/**
 * Reduced-verbatim `herdr api snapshot` envelope from live herdr 0.7.4
 * (EP152 tide-runtime-control-plane workspace, 2026-07-18). Row values are
 * verbatim; the live payload carried 7 workspaces / 21 tabs / 41 panes /
 * 21 agents — this keeps 2/1/2/1 including the LETTER-SUFFIX pane id
 * "w2:pE" (workspaces past p9 use alphanumeric suffixes) and the focus
 * triple. `agents` rows share the pane shape minus `scroll`; `layouts`
 * exists live but is elided here.
 */
export const apiSnapshotLive074 = {
  id: "cli:api:snapshot",
  result: {
    snapshot: {
      version: "0.7.4",
      protocol: 16,
      focused_workspace_id: "w7",
      focused_tab_id: "w7:t3",
      focused_pane_id: "w7:p3",
      workspaces: [
        {
          active_tab_id: "w2:t7",
          agent_status: "blocked",
          focused: false,
          label: "ep139-routing-wsp",
          number: 2,
          pane_count: 16,
          tab_count: 7,
          workspace_id: "w2",
        },
        {
          active_tab_id: "w7:t3",
          agent_status: "working",
          focused: true,
          label: "tide-runtime-control-plane",
          number: 7,
          pane_count: 8,
          tab_count: 4,
          workspace_id: "w7",
        },
      ],
      tabs: [
        {
          agent_status: "working",
          focused: true,
          label: "multiplexers",
          number: 3,
          pane_count: 2,
          tab_id: "w7:t3",
          workspace_id: "w7",
        },
      ],
      panes: [
        {
          agent_status: "unknown",
          cwd: "/a/src/_sessiondata/b7e65d20-558a-449a-8767-9f306a001ec5/plans",
          focused: false,
          foreground_cwd: "/a/src/_sessiondata/b7e65d20-558a-449a-8767-9f306a001ec5/plans",
          pane_id: "w2:pE",
          revision: 2,
          scroll: { max_offset_from_bottom: 43, offset_from_bottom: 0, viewport_rows: 8 },
          tab_id: "w2:t1",
          terminal_id: "term_656dc526a065912",
          terminal_title: "mia@eury: /a/src/_sessiondata/b7e65d20-558a-449a-8767-9f306a001ec5/plans",
          terminal_title_stripped: "mia@eury: /a/src/_sessiondata/b7e65d20-558a-449a-8767-9f306a001ec5/plans",
          workspace_id: "w2",
        },
        {
          agent: "claude",
          agent_status: "working",
          cwd: "/usr/local/src/mightyeagle",
          focused: true,
          foreground_cwd: "/usr/local/src/mightyeagle",
          label: "herdr-backend",
          pane_id: "w7:p3",
          revision: 3,
          scroll: { max_offset_from_bottom: 0, offset_from_bottom: 0, viewport_rows: 24 },
          tab_id: "w7:t3",
          terminal_id: "term_656ea6eeaf5d636",
          terminal_title: "⠐ Implement Herdr backend for Tide runtime",
          terminal_title_stripped: "Implement Herdr backend for Tide runtime",
          workspace_id: "w7",
        },
      ],
      agents: [
        {
          agent: "claude",
          agent_status: "working",
          cwd: "/usr/local/src/mightyeagle",
          focused: true,
          foreground_cwd: "/usr/local/src/mightyeagle",
          pane_id: "w7:p3",
          revision: 3,
          tab_id: "w7:t3",
          terminal_id: "term_656ea6eeaf5d636",
          terminal_title: "⠐ Implement Herdr backend for Tide runtime",
          terminal_title_stripped: "Implement Herdr backend for Tide runtime",
          workspace_id: "w7",
        },
      ],
    },
  },
}

/**
 * The COMPLETE socket method surface advertised by live herdr 0.7.4
 * (protocol 16) — all 85 `schemas.request.oneOf[*].properties.method.const`
 * values, verbatim and sorted, from `herdr api schema --json` (EP152
 * 2026-07-18). The full list — not a subset curated around what the client
 * reads — so capability-derivation tests are grounded in the real
 * advertisement, not in a mirror of the code under test (W10c).
 */
export const apiSchemaMethodsLive074 = [
  "agent.explain", "agent.focus", "agent.get", "agent.list",
  "agent.read", "agent.rename", "agent.send", "agent.start",
  "client.window_title.clear", "client.window_title.set", "events.subscribe", "events.wait",
  "integration.install", "integration.uninstall", "layout.apply", "layout.export",
  "layout.set_split_ratio", "notification.show", "pane.clear_agent_authority", "pane.close",
  "pane.current", "pane.edges", "pane.focus", "pane.focus_direction",
  "pane.get", "pane.graphics.clear", "pane.graphics.info", "pane.graphics.set",
  "pane.layout", "pane.list", "pane.move", "pane.neighbor",
  "pane.process_info", "pane.read", "pane.release_agent", "pane.rename",
  "pane.report_agent", "pane.report_agent_session", "pane.report_metadata", "pane.resize",
  "pane.send_input", "pane.send_keys", "pane.send_text", "pane.split",
  "pane.swap", "pane.wait_for_output", "pane.zoom", "ping",
  "plugin.action.invoke", "plugin.action.list", "plugin.disable", "plugin.enable",
  "plugin.link", "plugin.list", "plugin.log.list", "plugin.pane.close",
  "plugin.pane.focus", "plugin.pane.open", "plugin.unlink", "popup.close",
  "server.agent_manifests", "server.live_handoff", "server.reload_agent_manifests", "server.reload_config",
  "server.stop", "session.snapshot", "tab.close", "tab.create",
  "tab.focus", "tab.get", "tab.list", "tab.move",
  "tab.rename", "workspace.close", "workspace.create", "workspace.focus",
  "workspace.get", "workspace.list", "workspace.move", "workspace.rename",
  "workspace.report_metadata", "worktree.create", "worktree.list", "worktree.open",
  "worktree.remove",
]

/**
 * Reduced-verbatim `herdr api schema --json` document from the same live
 * herdr 0.7.4 (protocol 16, schema_version 1). It is a BARE document — no
 * id/result envelope. `oneOf` carries ALL 85 live method variants (real
 * consts, real entry shape); `$defs`, params refs, and the other schemas
 * (event, success_response, …) are elided.
 */
export const apiSchemaLive074 = {
  $schema: "https://json-schema.org/draft/2020-12/schema",
  title: "Herdr API",
  protocol: 16,
  schema_version: 1,
  schemas: {
    request: {
      oneOf: apiSchemaMethodsLive074.map((m) => ({
        properties: { method: { const: m, type: "string" } },
        required: ["method"],
        type: "object",
      })),
    },
  },
}

export const json = (value: unknown): string => JSON.stringify(value)
