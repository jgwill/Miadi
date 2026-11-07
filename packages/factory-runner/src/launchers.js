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

/** Providers a connector brief launches only with its requester's own authorization (jgwill/Miadi#926). */
export const CHOICE_PROVIDERS = Object.freeze(["codex"]);

/**
 * Whether a brief may start this launcher. A brief the Miadi connector wrote (type="connector-run")
 * starts Codex only when it names Codex and carries what authorized it: provider_authorization=
 * "person_choice" with provider_choice="provider_choice:<id>" (the requester chose Codex for this
 * mission on its approval page), or "policy_selectable" with provider_policy="provider_policy:<id>"
 * (the requester's own policy). Codex reached any other way (the default provider, a launcher= or a
 * configured launcher whose program is codex) is refused before a session opens. Briefs a person
 * wrote in their own scratchpad are theirs and are not checked here. Returns null, or the reason.
 */
export function providerGuard(attrs, launcher) {
  if (attrs.type !== "connector-run" || !launcher || launcher.error) return null;
  const program = basename(String(launcher.command ?? "").trim().split(/\s+/)[0] ?? "").toLowerCase();
  const id = CHOICE_PROVIDERS.find((p) => launcher.provider === p || program.includes(p));
  if (!id) return null;
  if (attrs.provider !== id) {
    return `this connector brief names ${attrs.provider ? `provider "${attrs.provider}"` : "no provider"}, but its launcher would start ${id} (${launcher.from}); nothing was opened (jgwill/Miadi#926)`;
  }
  const how = attrs.provider_authorization;
  const ref = how === "person_choice" ? attrs.provider_choice : how === "policy_selectable" ? attrs.provider_policy : undefined;
  const prefix = how === "person_choice" ? "provider_choice:" : "provider_policy:";
  if (!ref || !ref.startsWith(prefix)) {
    return `${id} starts for a connector brief only with its requester's own choice for the mission; this brief carries none, so nothing was opened (jgwill/Miadi#926)`;
  }
  return null;
}

/**
 * Whether a brief may name its model on this launcher. A model is a Claude Code model
 * (jgwill/Miadi#943): a brief naming one for another agent is refused, so nothing runs on a provider
 * or a model nobody chose. Returns null, or the reason.
 */
export function modelGuard(attrs, launcher) {
  if (!attrs.model || !launcher || launcher.error || launcher.agent === "claude") return null;
  return `this brief names the Claude Code model ${attrs.model}, but its launcher would start ${launcher.provider} (${launcher.from}); nothing was opened (jgwill/Miadi#943)`;
}

/** The launch flag that names the model, or null. */
export function modelFlag(launcher, attrs = {}) {
  return launcher.agent === "claude" && attrs.model ? `--model ${attrs.model}` : null;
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
