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

/** The same workspace after a pane closed — "tide-lane" now has a DIFFERENT id. */
export const paneListCompacted = {
  result: {
    panes: [{ pane_id: "1-1", label: "tide-lane", focused: true, agent_status: "idle" }],
  },
}

/** Forward-compat shape: a bare array instead of a result envelope. */
export const paneListBareArray = [{ pane_id: "3-1", label: "solo" }]

export const workspaceList = {
  result: { workspaces: [{ workspace_id: "1", label: "mightyeagle" }] },
}

export const tabList = {
  result: { tabs: [{ tab_id: "1:1", label: "main" }] },
}

export const waitOutput = {
  result: { pane_id: "1-2", matched: "ready on port 3000" },
}

export const waitAgentStatus = {
  result: { pane_id: "1-1", agent_status: "done" },
}

export const paneReadText = "line one\nline two\nline three\n"

export const json = (value: unknown): string => JSON.stringify(value)
