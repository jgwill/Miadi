import assert from "node:assert/strict";
import { test } from "node:test";

import { isClaudeCommand, remoteControlFlag, remoteControlLine, resolveLauncher } from "../src/index.js";
import { testConfig } from "./helpers.mjs";

const cfg = testConfig(undefined, {}, { launchers: { claude: { command: "claudeyolochronicle" }, mytool: { command: "mytool --yes" } } });
const name = "connector-261101-9e7e2c1f";

test("provider= is honoured: the brief's provider picks its launcher from the table", () => {
  assert.deepEqual(
    { ...resolveLauncher({ provider: "codex" }, cfg) },
    { provider: "codex", command: "codex", agent: "other", steps: [], settleSec: 10, from: "provider=" },
  );
  assert.equal(resolveLauncher({ provider: "copilot" }, cfg).command, "copilot");
  assert.equal(resolveLauncher({ provider: "pi" }, cfg).command, "pi");
  assert.equal(resolveLauncher({ provider: "mytool" }, cfg).command, "mytool --yes");
  const claude = resolveLauncher({ provider: "claude" }, cfg);
  assert.equal(claude.command, "claudeyolochronicle");
  assert.equal(claude.agent, "claude");
  assert.match(resolveLauncher({ provider: "gemini" }, cfg).error, /no launcher for provider "gemini"/);
});

test("no provider= means the default provider", () => {
  const l = resolveLauncher({}, cfg);
  assert.equal(l.provider, "claude");
  assert.equal(l.command, "claudeyolochronicle");
  assert.equal(l.from, "defaultProvider");
});

test("launcher= wins over provider=, and is Claude Code when its program name says so", () => {
  const explicit = resolveLauncher({ launcher: "/usr/local/bin/miaclaudeyolo --x", provider: "codex" }, cfg);
  assert.equal(explicit.command, "/usr/local/bin/miaclaudeyolo --x");
  assert.equal(explicit.agent, "claude");
  assert.equal(explicit.from, "launcher=");
  const other = resolveLauncher({ launcher: "pi --fast" }, cfg);
  assert.equal(other.agent, "other");
  assert.equal(other.provider, "custom");
  assert.equal(isClaudeCommand("claude --model opus"), true);
  assert.equal(isClaudeCommand("codex"), false);
});

test("Remote Control runs for Claude Code only, and is off by remote_control=\"0\" or by the env", () => {
  const claude = resolveLauncher({}, cfg);
  assert.equal(remoteControlLine(name, claude, cfg), `/remote-control ${name}`);
  assert.equal(remoteControlFlag(name, claude, cfg), `--remote-control ${name}`);
  assert.equal(remoteControlFlag(name, claude, cfg, { remote_control: "0" }), null);
  assert.equal(remoteControlFlag("bad name; rm", claude, cfg), null);
  assert.equal(remoteControlLine(name, claude, cfg, { remote_control: "0" }), null);
  assert.equal(remoteControlLine(name, claude, cfg, { remote_control: "off" }), null);
  assert.equal(remoteControlLine(name, claude, cfg, { remote_control: "1" }), `/remote-control ${name}`);
  const envOff = testConfig(undefined, { MIADI_CONNECTOR_CLAUDE_REMOTE_CONTROL: "0" });
  assert.equal(remoteControlLine(name, resolveLauncher({}, envOff), envOff), null);
  assert.equal(remoteControlLine(name, resolveLauncher({ provider: "codex" }, cfg), cfg), null);
  assert.equal(remoteControlLine("bad name; rm", claude, cfg), null);
  const noSteps = testConfig(undefined, {}, { launchers: { claude: { steps: [] } } });
  assert.equal(remoteControlLine(name, resolveLauncher({}, noSteps), noSteps), null);
});
