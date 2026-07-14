import assert from "node:assert/strict";
import { test } from "node:test";

import { defaultLayout, filterEventsForPane, tmuxScript } from "../src/mux";
import { createMuxBackend, type MuxCommandRunner } from "../src/mux/backends";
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

test("tmux and herdr implement the same backend interface", async () => {
  const layout = defaultLayout("test-session", [makeAgent("builder", [], "b1")]);
  const tmuxCalls: string[][] = [];
  let tmuxPane = 0;
  const tmuxRunner: MuxCommandRunner = async (command, args) => {
    tmuxCalls.push([command, ...args]);
    return { stdout: args[0]?.startsWith("new-") ? `%${++tmuxPane}\n` : "", stderr: "" };
  };
  const tmux = createMuxBackend("tmux");
  const tmuxSession = await tmux.launch({ layout, eventLogDir: "/tmp/logs" }, tmuxRunner);
  assert.equal(tmuxSession.provider, "tmux");
  assert.equal(tmuxSession.panes.length, layout.panes.length);
  assert.equal(tmux.descriptor.capabilities.agentStatus, false);
  assert.ok(tmuxCalls.some((call) => call[1] === "send-keys"));

  const herdrCalls: string[][] = [];
  let nextPane = 0;
  const herdrRunner: MuxCommandRunner = async (command, args) => {
    herdrCalls.push([command, ...args]);
    if (args[0] === "workspace" && args[1] === "create") {
      return {
        stdout: JSON.stringify({
          result: {
            workspace: { workspace_id: "w1" },
            root_pane: { pane_id: "w1:p1" }
          }
        }),
        stderr: ""
      };
    }
    if (args[0] === "tab" && args[1] === "create") {
      nextPane++;
      return {
        stdout: JSON.stringify({
          result: {
            tab: { tab_id: `w1:t${nextPane + 1}` },
            root_pane: { pane_id: `w1:p${nextPane + 1}` }
          }
        }),
        stderr: ""
      };
    }
    return { stdout: "", stderr: "" };
  };
  const herdr = createMuxBackend("herdr");
  const herdrSession = await herdr.launch({ layout, eventLogDir: "/tmp/logs" }, herdrRunner);
  assert.equal(herdrSession.provider, "herdr");
  assert.equal(herdrSession.providerSessionId, "w1");
  assert.equal(herdrSession.panes.length, layout.panes.length);
  assert.equal(herdr.descriptor.capabilities.agentStatus, true);
  assert.ok(herdrCalls.some((call) => call[1] === "pane" && call[2] === "run"));
});
