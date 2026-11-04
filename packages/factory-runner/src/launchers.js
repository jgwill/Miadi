// A launcher per provider: the command typed into a new session's shell, how the runner knows
// the agent is ready, and the steps it takes before the brief goes in.
//
//   agent "claude"  Claude Code writes ~/.claude/sessions/<pid>.json with its tmux pane and
//                   idle | busy, so the runner waits for idle and checks the brief was submitted.
//   agent "other"   no such record: the runner waits settleSec after typing the command, sends
//                   the line once, and records the submission as unverified.
//
// Steps: "remote-control" starts Claude Code with `--remote-control <session name>`, so the
// person can follow the session from claude.ai or the Claude app under the same name.

import { basename } from "node:path";

import { isOff } from "./brief.js";

export const DEFAULT_LAUNCHERS = Object.freeze({
  claude: Object.freeze({ command: "claude", agent: "claude", steps: Object.freeze(["remote-control"]) }),
  codex: Object.freeze({ command: "codex", agent: "other", steps: Object.freeze([]), settleSec: 10 }),
  pi: Object.freeze({ command: "pi", agent: "other", steps: Object.freeze([]), settleSec: 10 }),
  copilot: Object.freeze({ command: "copilot", agent: "other", steps: Object.freeze([]), settleSec: 10 }),
});

export const KNOWN_STEPS = Object.freeze(["remote-control"]);

/** The config's launchers over the defaults, field by field, checked. */
export function mergeLaunchers(defaults, overrides) {
  const out = {};
  for (const [id, l] of Object.entries(defaults)) out[id] = { ...l, steps: [...l.steps] };
  if (overrides === undefined || overrides === null) return out;
  if (typeof overrides !== "object" || Array.isArray(overrides)) throw new Error("launchers must be an object keyed by provider");
  for (const [id, l] of Object.entries(overrides)) {
    if (!l || typeof l !== "object") throw new Error(`launchers.${id} must be an object`);
    const merged = { agent: "other", steps: [], settleSec: 10, ...(out[id] ?? {}), ...l };
    if (typeof merged.command !== "string" || !merged.command.trim()) throw new Error(`launchers.${id}.command is empty`);
    if (!["claude", "other"].includes(merged.agent)) throw new Error(`launchers.${id}.agent must be "claude" or "other"`);
    for (const step of merged.steps) if (!KNOWN_STEPS.includes(step)) throw new Error(`launchers.${id}.steps: unknown step "${step}"`);
    out[id] = merged;
  }
  return out;
}

/** True when a command's program name contains "claude" (claude, claudeyolochronicle, /usr/bin/miaclaudeyolo). */
export function isClaudeCommand(command) {
  return /claude/i.test(basename(String(command ?? "").trim().split(/\s+/)[0] ?? ""));
}

/**
 * The launcher for one brief. An explicit launcher= wins and is read as Claude Code when its
 * program name says so; otherwise provider= (or the default provider) picks from the table.
 * Returns { provider, command, agent, steps, settleSec } or { error }.
 */
export function resolveLauncher(attrs, cfg) {
  if (attrs.launcher) {
    const claude = isClaudeCommand(attrs.launcher);
    const base = claude ? cfg.launchers.claude : null;
    return {
      provider: attrs.provider ?? (claude ? "claude" : "custom"),
      command: attrs.launcher,
      agent: claude ? "claude" : "other",
      steps: claude ? [...(base?.steps ?? ["remote-control"])] : [],
      settleSec: 10,
      from: "launcher=",
    };
  }
  const provider = attrs.provider || cfg.defaultProvider;
  const l = cfg.launchers[provider];
  if (!l) return { error: `no launcher for provider "${provider}"; known: ${Object.keys(cfg.launchers).join(", ")}` };
  return { provider, command: l.command, agent: l.agent, steps: [...l.steps], settleSec: l.settleSec ?? 10, from: attrs.provider ? "provider=" : "defaultProvider" };
}

/**
 * The Remote Control line for a new Claude Code session, or null: when the launcher has no
 * such step, the config or the brief turns it off, or the name is not one plain word.
 */
export function remoteControlLine(name, launcher, cfg, attrs = {}) {
  if (launcher.agent !== "claude" || !launcher.steps.includes("remote-control")) return null;
  if (!cfg.remoteControl || isOff(attrs.remote_control)) return null;
  if (!/^[A-Za-z0-9._-]{1,80}$/.test(name)) return null;
  return `/remote-control ${name}`;
}

/**
 * The launch flag that turns Remote Control on, or null under the same rules as
 * remoteControlLine. A flag on the command line cannot be swallowed by the input box: on
 * 2026-11-04 a typed `/remote-control <name>` lost its Enter and took the brief line as its
 * arguments, so the session never saw the brief.
 */
export function remoteControlFlag(name, launcher, cfg, attrs = {}) {
  return remoteControlLine(name, launcher, cfg, attrs) ? `--remote-control ${name}` : null;
}
