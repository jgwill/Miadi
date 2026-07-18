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

export const json = (value: unknown): string => JSON.stringify(value)
