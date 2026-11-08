// A fake tmux and a fake Claude Code session record, so delivery runs without a terminal.
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { loadConfig } from "../src/index.js";

export function scratch(prefix = "factory-runner-") {
  return mkdtempSync(join(tmpdir(), prefix));
}

/** A config whose every folder is inside one scratch folder. */
export function testConfig(dir = scratch(), extraEnv = {}, file) {
  const env = { HOME: join(dir, "home"), MIADI_FACTORY_DIR: join(dir, "factory"), CLAUDE_CONFIG_DIR: join(dir, "claude"), ...extraEnv };
  if (file) {
    mkdirSync(env.MIADI_FACTORY_DIR, { recursive: true });
    writeFileSync(join(env.MIADI_FACTORY_DIR, "factory.json"), JSON.stringify(file));
  }
  return loadConfig({ env });
}

export const SESSION_ID = "11111111-2222-3333-4444-555555555555";

export function writeAgent(cfg, name, status, sessionId = SESSION_ID, extra = {}) {
  mkdirSync(join(cfg.claudeDir, "sessions"), { recursive: true });
  writeFileSync(join(cfg.claudeDir, "sessions", "4242.json"), JSON.stringify({ tmux: `${name}:@1.%1`, status, sessionId, updatedAt: Date.now(), ...extra }));
}

/** Claude Code's transcript for the session, one record per line. */
export function writeTranscript(cfg, records, sessionId = SESSION_ID) {
  const dir = join(cfg.claudeDir, "projects", "-srv-work");
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, `${sessionId}.jsonl`), records.map((r) => JSON.stringify({ timestamp: new Date().toISOString(), ...r })).join("\n") + "\n");
}

/**
 * tmux as a list of what was typed. `agent` decides how the fake Claude Code answers an Enter:
 * the launcher makes it idle (with a Remote Control session when it was given
 * --remote-control, unless `bridge` is false), a slash command leaves it idle, any other line
 * makes it busy. `agent: "deaf"` never answers a line after the launcher.
 */
export function fakeTmux(cfg, { sessions = [], agent = "claude", launcher = "claude", bridge = true } = {}) {
  const live = new Set(sessions);
  const actions = [];
  let typed = "";
  let current = null;
  return {
    actions,
    live,
    exists: (name) => live.has(name),
    newSession(name, cwd) {
      live.add(name);
      current = name;
      actions.push(["new-session", name, cwd]);
    },
    firstPane(name) {
      current = name;
      return "%1";
    },
    capture: () => "mia@host:~$ ",
    type(pane, text) {
      typed = text;
      actions.push(["type", text]);
    },
    enter() {
      actions.push(["enter"]);
      if (agent === "other") return;
      if (typed === launcher || typed.startsWith(`${launcher} `)) {
        const rc = bridge && / --remote-control /.test(typed) ? { bridgeSessionId: "session_01FakeBridge" } : {};
        writeAgent(cfg, current, "idle", SESSION_ID, rc);
      } else if (agent === "deaf") return;
      else if (typed.startsWith("/")) writeAgent(cfg, current, "idle");
      else writeAgent(cfg, current, "busy");
    },
  };
}

export const typedLines = (t) => t.actions.filter(([a]) => a === "type").map(([, text]) => text);
