import assert from "node:assert/strict";
import { test } from "node:test";

import { defaultLayout, filterEventsForPane, tmuxScript } from "../src/mux";
import { makeAgent, makeTerminalEvent } from "../src/types";

test("defaultLayout creates board-summary pane + per-agent panes + file-events pane", () => {
  const agents = [
    makeAgent("conductor", [], "c1"),
    makeAgent("builder", [], "b1"),
    makeAgent("scout", [], "s1")
  ];
  const layout = defaultLayout("my-session", agents);

  assert.equal(layout.sessionName, "my-session");
  // board-summary + 3 agents + file-events = 5
  assert.equal(layout.panes.length, 5);
  assert.equal(layout.panes[0]?.paneId, "board-summary");
  assert.equal(layout.panes[layout.panes.length - 1]?.paneId, "file-events");
});

test("filterEventsForPane filters by channel", () => {
  const events = [
    makeTerminalEvent({ channel: "board", kind: "board_started", message: "started", traceId: "t1" }),
    makeTerminalEvent({ channel: "agent", kind: "builder_started_task", message: "builder", traceId: "t2" }),
    makeTerminalEvent({ channel: "file", kind: "file_locked", message: "locked", traceId: "t3" })
  ];

  const boardPane = { paneId: "board", label: "Board", filter: { channel: "board" as const }, priority: 0 };
  const filtered = filterEventsForPane(events, boardPane);

  assert.equal(filtered.length, 1);
  assert.equal(filtered[0]?.channel, "board");
});

test("filterEventsForPane filters by agentId", () => {
  const events = [
    makeTerminalEvent({ channel: "agent", kind: "builder_started_task", message: "b1", agentId: "builder-1", traceId: "t1" }),
    makeTerminalEvent({ channel: "agent", kind: "builder_started_task", message: "b2", agentId: "builder-2", traceId: "t2" })
  ];

  const pane = { paneId: "b1-pane", label: "Builder 1", filter: { agentId: "builder-1" }, priority: 0 };
  const filtered = filterEventsForPane(events, pane);

  assert.equal(filtered.length, 1);
  assert.equal(filtered[0]?.agentId, "builder-1");
});

test("tmuxScript produces a shell script with new-session", () => {
  const layout = defaultLayout("test-session", [makeAgent("builder", [], "b1")]);
  const script = tmuxScript(layout, "/tmp/logs");
  assert.ok(script.includes("tmux new-session"));
  assert.ok(script.includes("test-session"));
  assert.ok(script.includes("tail -F"));
});
