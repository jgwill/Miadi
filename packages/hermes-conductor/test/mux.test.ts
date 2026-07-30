import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { chmodSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { defaultLayout, filterEventsForPane, paneEventLogPaths, paneTailCommand, tmuxScript } from "../src/mux";
import { createMuxBackend, type MuxCommandRunner } from "../src/mux/backends";
import { makeAgent, makeTerminalEvent } from "../src/types";

function installFakeTmux(directory: string): string {
  const executable = join(directory, "tmux");
  writeFileSync(executable, `#!/usr/bin/env bash
set -euo pipefail
printf '%s\\n' "$*" >> "$TMUX_CALLS"
case "$1" in
  new-session)
    printf '$30\\n'
    ;;
  new-window)
    count=$(grep -c '^new-window ' "$TMUX_CALLS" || true)
    if [[ "\${FAIL_NEW_WINDOW:-0}" == "$count" ]]; then
      exit 17
    fi
    printf '%%%s\\n' "$((count + 1))"
    ;;
esac
`);
  chmodSync(executable, 0o755);
  return executable;
}

test("defaultLayout creates board-summary pane + per-agent panes + file-events pane", () => {
  const agents = [
    makeAgent("conductor", [], "c1"),
    makeAgent("builder", [], "b1"),
    makeAgent("scout", [], "s1")
  ];
  const layout = defaultLayout("my-session", agents);

  assert.equal(layout.sessionName, "my-session");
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
  assert.ok(script.includes("tail -qF"));
});

test("tmuxScript uses canonical event logs and never evaluates untrusted substitutions", () => {
  const marker = join(tmpdir(), `hermes-conductor-injection-${process.pid}`);
  rmSync(marker, { force: true });
  try {
    const hostileAgentId = `b1'$(touch ${marker})`;
    const layout = defaultLayout(`unsafe$(touch ${marker})`, [makeAgent("builder", [], hostileAgentId)]);
    const script = tmuxScript(layout, `/tmp/logs with spaces/it's$(touch ${marker})`);

    assert.match(script, /_conductor_board\.jsonl/);
    assert.match(script, /_conductor_agent\.jsonl/);
    assert.match(script, /_conductor_file\.jsonl/);
    assert.match(script, /--arg agent/);

    execFileSync("bash", ["-c", `tmux() { if [[ "$1" == "new-session" ]]; then printf '$1\\n'; elif [[ "$1" == "new-window" ]]; then printf '%%1\\n'; fi; }; export -f tmux\n${script}`]);
    assert.equal(existsSync(marker), false);
  } finally {
    rmSync(marker, { force: true });
  }
});

test("CLI mux output is shell-safe and uses canonical event logs", () => {
  const marker = join(tmpdir(), `hermes-conductor-cli-injection-${process.pid}`);
  rmSync(marker, { force: true });
  try {
    const cliPath = join(__dirname, "..", "src", "cli.js");
    const script = execFileSync(process.execPath, [
      cliPath,
      "mux",
      "--session",
      `unsafe$(touch ${marker})`
    ], {
      env: { ...process.env, CONDUCTOR_LOG_DIR: "/tmp/logs with spaces" },
      encoding: "utf8"
    });
    assert.match(script, /_conductor_board\.jsonl/);
    assert.match(script, /_conductor_agent\.jsonl/);
    assert.match(script, /_conductor_file\.jsonl/);
    execFileSync("bash", ["-c", `tmux() { if [[ "$1" == "new-session" ]]; then printf '$1\\n'; elif [[ "$1" == "new-window" ]]; then printf '%%1\\n'; fi; }; export -f tmux\n${script}`]);
    assert.equal(existsSync(marker), false);
  } finally {
    rmSync(marker, { force: true });
  }
});

test("tmuxScript routes each canonical stream to its created pane and cleans up partial launch", () => {
  const directory = mkdtempSync(join(tmpdir(), "hermes-conductor-tmux-script-"));
  const callsPath = join(directory, "calls.log");
  try {
    installFakeTmux(directory);
    writeFileSync(callsPath, "");
    const script = tmuxScript(defaultLayout("routing", [makeAgent("builder", [], "b1")]), "/tmp/logs");
    execFileSync("bash", ["-c", script], {
      env: { ...process.env, PATH: `${directory}:${process.env.PATH}`, TMUX_CALLS: callsPath }
    });
    const calls = readFileSync(callsPath, "utf8").split("\n").filter(Boolean);
    const sendKeys = calls.filter((call) => call.startsWith("send-keys "));
    assert.equal(sendKeys.length, 3);
    assert.match(sendKeys[0]!, /-t \$30 .*_conductor_board\.jsonl/);
    assert.match(sendKeys[1]!, /-t %2 .*_conductor_agent\.jsonl/);
    assert.match(sendKeys[2]!, /-t %3 .*_conductor_file\.jsonl/);
    assert.equal(calls.some((call) => call.startsWith("kill-session ")), false);

    writeFileSync(callsPath, "");
    assert.throws(() => execFileSync("bash", ["-c", script], {
      env: {
        ...process.env,
        PATH: `${directory}:${process.env.PATH}`,
        TMUX_CALLS: callsPath,
        FAIL_NEW_WINDOW: "1"
      },
      stdio: "pipe"
    }));
    const failedCalls = readFileSync(callsPath, "utf8").split("\n").filter(Boolean);
    assert.ok(failedCalls.some((call) => call === "kill-session -t $30"));
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test("tmux backend cleans up when provider identity output is malformed", async () => {
  const layout = defaultLayout("malformed", [makeAgent("builder", [], "b1")]);
  const calls: string[][] = [];
  const runner: MuxCommandRunner = async (command, args) => {
    calls.push([command, ...args]);
    if (args[0] === "new-session") return { stdout: "$44\tmissing-pane\n", stderr: "" };
    return { stdout: "", stderr: "" };
  };

  await assert.rejects(
    createMuxBackend("tmux").launch({ layout, eventLogDir: "/tmp/logs" }, runner),
    /did not return session id, session name, and pane id/
  );
  assert.ok(calls.some((call) => call[1] === "kill-session" && call.includes("$44")));
});

test("tmux backend honors cwd and uses the provider session id returned by tmux", async () => {
  const layout = defaultLayout("a.b", [makeAgent("builder", [], "b1")]);
  const calls: string[][] = [];
  let nextPane = 1;
  const runner: MuxCommandRunner = async (command, args) => {
    calls.push([command, ...args]);
    if (args[0] === "new-session") {
      return { stdout: "$1\ta_b\t%1\n", stderr: "" };
    }
    if (args[0] === "new-window") {
      nextPane++;
      return { stdout: `%${nextPane}\n`, stderr: "" };
    }
    return { stdout: "", stderr: "" };
  };

  const tmux = createMuxBackend("tmux");
  const session = await tmux.launch({ layout, eventLogDir: "/tmp/logs", cwd: "/work tree" }, runner);
  assert.equal(session.providerSessionId, "$1");
  assert.equal(tmux.descriptor.transport, "cli");
  // Pinned to the EP152 matrix reconciled in #500 — `-P -F '#{session_id}…'`
  // below is exactly the structured inventory this flag claims.
  assert.deepEqual(tmux.descriptor.capabilities, {
    createSessions: true,
    persistentSessions: true,
    structuredInventory: true,
    agentStatus: false,
    eventSubscription: false
  });
  const createCalls = calls.filter((call) => call[1] === "new-session" || call[1] === "new-window");
  assert.ok(createCalls.every((call) => call.includes("-c") && call.includes("/work tree")));
  assert.ok(calls.filter((call) => call[1] === "new-window").every((call) => call.includes("$1")));
});

test("both backends reject empty layouts", async () => {
  const empty = { sessionName: "empty", panes: [] };
  const runner: MuxCommandRunner = async () => ({ stdout: "", stderr: "" });
  await assert.rejects(
    createMuxBackend("tmux").launch({ layout: empty, eventLogDir: "/tmp/logs" }, runner),
    /empty multiplexer layout/
  );
  await assert.rejects(
    createMuxBackend("herdr").launch({ layout: empty, eventLogDir: "/tmp/logs" }, runner),
    /empty multiplexer layout/
  );
});

test("backends roll back partially created topology after launch failure", async () => {
  const layout = defaultLayout("rollback", [makeAgent("builder", [], "b1")]);

  const tmuxCalls: string[][] = [];
  const tmuxRunner: MuxCommandRunner = async (command, args) => {
    tmuxCalls.push([command, ...args]);
    if (args[0] === "new-session") return { stdout: "$9\trollback\t%1\n", stderr: "" };
    if (args[0] === "new-window") throw new Error("tmux launch failed");
    return { stdout: "", stderr: "" };
  };
  await assert.rejects(
    createMuxBackend("tmux").launch({ layout, eventLogDir: "/tmp/logs" }, tmuxRunner),
    /tmux launch failed/
  );
  assert.ok(tmuxCalls.some((call) => call[1] === "kill-session" && call.includes("$9")));

  const herdrCalls: string[][] = [];
  const herdrRunner: MuxCommandRunner = async (command, args) => {
    herdrCalls.push([command, ...args]);
    if (args[0] === "workspace" && args[1] === "create") {
      return {
        stdout: JSON.stringify({
          result: { workspace: { workspace_id: "w9" }, root_pane: { pane_id: "w9:p1" } }
        }),
        stderr: ""
      };
    }
    if (args[0] === "tab" && args[1] === "create") throw new Error("herdr launch failed");
    return { stdout: "", stderr: "" };
  };
  await assert.rejects(
    createMuxBackend("herdr").launch({ layout, eventLogDir: "/tmp/logs" }, herdrRunner),
    /herdr launch failed/
  );
  assert.ok(herdrCalls.some((call) => call[1] === "workspace" && call[2] === "close" && call.includes("w9")));
});

test("tmux and herdr implement the same backend interface", async () => {
  const layout = defaultLayout("test-session", [makeAgent("builder", [], "b1")]);
  const tmuxCalls: string[][] = [];
  let tmuxPane = 0;
  const tmuxRunner: MuxCommandRunner = async (command, args) => {
    tmuxCalls.push([command, ...args]);
    if (args[0] === "new-session") {
      tmuxPane++;
      return { stdout: `$1\ttest-session\t%${tmuxPane}\n`, stderr: "" };
    }
    return { stdout: args[0] === "new-window" ? `%${++tmuxPane}\n` : "", stderr: "" };
  };
  const tmux = createMuxBackend("tmux");
  const tmuxSession = await tmux.launch({ layout, eventLogDir: "/tmp/logs" }, tmuxRunner);
  assert.equal(tmuxSession.provider, "tmux");
  assert.equal(tmuxSession.providerSessionId, "$1");
  assert.equal(tmuxSession.panes.length, layout.panes.length);
  assert.equal(tmux.descriptor.capabilities.agentStatus, false);
  assert.equal(tmux.descriptor.transport, "cli");
  assert.equal(tmux.descriptor.capabilities.eventSubscription, false);
  assert.ok(tmuxCalls.some((call) => call[1] === "send-keys"));
  assert.ok(tmuxCalls.some((call) => call.some((value) => value.includes("_conductor_board.jsonl"))));
  assert.ok(tmuxCalls.some((call) => call.some((value) => value.includes("_conductor_agent.jsonl"))));
  assert.ok(tmuxCalls.some((call) => call.some((value) => value.includes("_conductor_file.jsonl"))));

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
  assert.ok(herdrCalls.some((call) => call.some((value) => value.includes("_conductor_board.jsonl"))));
  assert.ok(herdrCalls.some((call) => call.some((value) => value.includes("_conductor_agent.jsonl"))));
  assert.ok(herdrCalls.some((call) => call.some((value) => value.includes("_conductor_file.jsonl"))));

  // EVERY pane must receive a `pane rename <id> <label>` — `tab create --label`
  // names the tab, not the pane, and a label-less pane is unreachable by
  // @miadi/tide's label→id resolution (EP137 live fact).
  const renames = herdrCalls.filter((call) => call[1] === "pane" && call[2] === "rename");
  assert.equal(renames.length, layout.panes.length, "one pane rename per pane");
  for (const [index, pane] of layout.panes.entries()) {
    assert.equal(renames[index]?.[4], pane.label, `pane ${pane.paneId} renamed to its label`);
  }
});

test("herdr launch failures name the verb without echoing argv", async () => {
  const failingRunner: MuxCommandRunner = async (_command, args) => {
    if (args[0] === "workspace") {
      throw Object.assign(
        new Error("Command failed: herdr workspace create --label secret-session --no-focus"),
        { code: 1, stderr: '{"error":{"code":"socket_unavailable"}}' }
      );
    }
    return { stdout: "", stderr: "" };
  };
  const herdr = createMuxBackend("herdr");
  await assert.rejects(
    () =>
      herdr.launch(
        {
          layout: {
            sessionName: "secret-session",
            panes: [{ paneId: "p1", label: "root", filter: { agentId: "a1" }, priority: 0 }]
          },
          eventLogDir: "/tmp/logs"
        },
        failingRunner
      ),
    (err: unknown) =>
      err instanceof Error &&
      err.message.includes("herdr workspace create failed") &&
      err.message.includes("socket_unavailable") &&
      !err.message.includes("secret-session")
  );
});

test("an agent pane can deliver every event filterEventsForPane routes to it", () => {
  // defaultLayout builds per-agent panes with an agentId and no channel. A
  // builder's lock conflicts carry its agentId but are written to the file
  // stream, so a pane reading only _conductor_agent.jsonl would drop exactly
  // the events an operator watches that pane for — and would contradict
  // filterEventsForPane, which matches them on agentId alone.
  const layout = defaultLayout("agent-reach", [makeAgent("builder", [], "b1")]);
  const agentPane = layout.panes.find((pane) => pane.paneId === "agent-b1");
  assert.ok(agentPane, "defaultLayout produces a per-agent pane");

  const events = [
    makeTerminalEvent({ channel: "agent", kind: "builder_started_task", message: "b1 started", agentId: "b1", traceId: "t1" }),
    makeTerminalEvent({ channel: "file", kind: "lock_conflict_detected", message: "b1 blocked on /f", agentId: "b1", traceId: "t2" }),
    makeTerminalEvent({ channel: "board", kind: "board_metrics_changed", message: "metrics", agentId: "b1", traceId: "t3" })
  ];

  const routed = filterEventsForPane(events, agentPane);
  assert.equal(routed.length, 3, "all three are routed to the pane by agentId");

  // Every channel those events live on must be reachable from the pane.
  const paths = paneEventLogPaths("/logs", agentPane);
  for (const event of routed) {
    assert.ok(
      paths.some((path) => path.endsWith(`_conductor_${event.channel}.jsonl`)),
      `pane must read the ${event.channel} stream`
    );
  }

  const command = paneTailCommand("/logs", agentPane);
  assert.ok(command.includes("tail -qF"), "-q suppresses tail's multi-file banners");
  assert.ok(command.includes("--arg agent 'b1'"), "still filtered to this agent");

  // A pane that names a channel stays narrow.
  const boardPane = layout.panes.find((pane) => pane.paneId === "board-summary");
  assert.ok(boardPane);
  assert.deepEqual(paneEventLogPaths("/logs", boardPane), ["/logs/_conductor_board.jsonl"]);
});
