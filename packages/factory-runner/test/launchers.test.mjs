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
  assert.equal(resolveLauncher({ provider: "copilot" }, cfg).command, "copilot --experimental");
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

// ── a connector brief starts Codex only with its requester's own authorization (jgwill/Miadi#926) ──
import { providerGuard } from "../src/index.js";

const run = (attrs) => ({ type: "connector-run", record: "run_request:926", ...attrs });

test("926: a connector brief naming codex without the requester's authorization is refused before anything opens", () => {
  const attrs = run({ provider: "codex" });
  assert.match(providerGuard(attrs, resolveLauncher(attrs, cfg)), /only with its requester's own choice/);
  const forged = run({ provider: "codex", provider_authorization: "person_choice", provider_choice: "approved-by-chatgpt" });
  assert.match(providerGuard(forged, resolveLauncher(forged, cfg)), /carries none/, "an authorization must name a choice record id (its shape; the record itself is checked by the connector, and the queue folder's permissions are the boundary)");
});

test("926: codex with the requester's choice or own policy may start; other providers need nothing", () => {
  const chosen = run({ provider: "codex", provider_authorization: "person_choice", provider_choice: "provider_choice:2f1c" });
  assert.equal(providerGuard(chosen, resolveLauncher(chosen, cfg)), null);
  const policy = run({ provider: "codex", provider_authorization: "policy_selectable", provider_policy: "provider_policy:9a0b" });
  assert.equal(providerGuard(policy, resolveLauncher(policy, cfg)), null);
  for (const provider of ["claude", "copilot", "pi"]) assert.equal(providerGuard(run({ provider }), resolveLauncher(run({ provider }), cfg)), null, provider);
  assert.equal(providerGuard(run({}), resolveLauncher(run({}), cfg)), null, "the default provider here is Claude Code");
});

test("926: Codex reached without being named (a codex default, an alias, launcher=) is refused for a connector brief", () => {
  const codexDefault = testConfig(undefined, {}, { defaultProvider: "codex" });
  assert.match(providerGuard(run({}), resolveLauncher(run({}), codexDefault)), /names no provider, but its launcher would start codex \(defaultProvider\)/);
  const aliased = testConfig(undefined, {}, { launchers: { copilot: { command: "codex --yolo" } } });
  assert.match(providerGuard(run({ provider: "copilot" }), resolveLauncher(run({ provider: "copilot" }), aliased)), /would start codex/);
  const viaLauncher = run({ launcher: "/usr/local/bin/codex exec" });
  assert.match(providerGuard(viaLauncher, resolveLauncher(viaLauncher, cfg)), /would start codex \(launcher=\)/);
});

test("926: a brief a person wrote in their own scratchpad is not checked", () => {
  assert.equal(providerGuard({ provider: "codex" }, resolveLauncher({ provider: "codex" }, cfg)), null);
});
