/**
 * Which terminal agents a correction can reach, and how that is known (jgwill/Miadi#942).
 * STEERING.md beside this package holds the contract. This file holds the matrix and the host check.
 *
 * Every line of TESTED_ON came from a real disposable session of that provider, whose next decision
 * changed after the correction. A provider is not listed as steerable from reading its documentation,
 * and an installed CLI whose version is not listed reads as untested, not as supported.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

export const STEERING_CONTRACT_ID = "miadi.steering/1";

export const INBOX_ROUTES = ["claude_hook_inbox", "pi_steer_queue", "copilot_session_send", "codex_hook_inbox"] as const;
export type InboxRoute = (typeof INBOX_ROUTES)[number];
export const isInboxRoute = (route: unknown): route is InboxRoute => (INBOX_ROUTES as readonly unknown[]).includes(route);

export type SteerableProvider = "claude" | "pi" | "copilot" | "codex";

export interface AdapterSpec {
  provider: SteerableProvider;
  name: string;
  route: InboxRoute;
  adapter: string;
  min_adapter_version: string;
  /** Where the correction enters while the agent works. */
  continuation: string;
  /** What happens when the agent is not working. */
  idle: string;
  /** True when the adapter starts a turn on an idle session itself, with nothing typed. */
  self_wakes: boolean;
  /** Which of the provider's own records shows what its model received. */
  evidence: "claude_transcript" | "pi_session" | "copilot_events" | "codex_rollout";
  /** The CLI versions a real session passed on, with the receipts' issue. */
  tested_on: { cli_version: string; adapter_version: string; at: string; cases: string[] }[];
  /** What this route does not do. Each was observed on a real session. */
  limits: string[];
  needs: string;
}

const CASES = ["busy", "no_next_tool", "idle", "two_sessions", "no_adapter", "restart"];

export const ADAPTERS: Record<SteerableProvider, AdapterSpec> = {
  claude: {
    provider: "claude",
    name: "Claude Code",
    route: "claude_hook_inbox",
    adapter: "miadi-session-observability",
    min_adapter_version: "0.1.34",
    continuation: "PostToolUse and PostToolUseFailure additionalContext in the same turn, then Stop decision block when no tool follows",
    idle: "The stop-watch hook wakes the model for 30 s after a turn ends. After that the factory runner types one line that holds none of the correction's words into its bound pane, unless someone's words sit at its prompt, and UserPromptSubmit presents the correction.",
    self_wakes: false,
    evidence: "claude_transcript",
    tested_on: [{ cli_version: "2.1.319", adapter_version: "0.1.39", at: "2026-11-06", cases: CASES }],
    limits: ["A running tool finishes first, so a long tool delays the correction by its own length.", "Hooks load at session start, so a session started before the adapter cannot be steered mid-turn."],
    needs: "miadi-session-observability 0.1.34 or later, enabled when the session started",
  },
  pi: {
    provider: "pi",
    name: "Pi coding agent",
    route: "pi_steer_queue",
    adapter: "@miadi/pi-session-observability",
    min_adapter_version: "0.1.2",
    continuation: "Pi's own steering queue, through its extension API: after the current assistant turn has run its tool calls, before the next model request",
    idle: "The adapter starts a run itself. Nothing is typed.",
    self_wakes: true,
    evidence: "pi_session",
    tested_on: [{ cli_version: "1.4.0", adapter_version: "0.1.2", at: "2026-11-06", cases: CASES }],
    limits: ["All of a turn's tool calls finish first, so a long batch delays the correction by its own length.", "Extensions load at session start or /reload, so a session started before the adapter cannot be steered."],
    needs: "@miadi/pi-session-observability 0.1.2 or later in ~/.pi/agent/settings.json packages, loaded when the session started",
  },
  copilot: {
    provider: "copilot",
    name: "GitHub Copilot CLI",
    route: "copilot_session_send",
    adapter: "miadi-steering (Copilot extension)",
    min_adapter_version: "0.1.0",
    continuation: "session.send with mode immediate, the door a person's Enter uses, held until the tools in flight have finished",
    idle: "The adapter starts a turn itself. Nothing is typed.",
    self_wakes: true,
    evidence: "copilot_events",
    tested_on: [{ cli_version: "1.0.107", adapter_version: "0.1.0", at: "2026-11-06", cases: CASES }],
    limits: [
      "Copilot loads extensions only when enabledFeatureFlags.EXTENSIONS is on, which the installer sets, so a session started before that cannot be steered.",
      "A shell command that starts just as the correction arrives is moved to the background and keeps running. Its line of work may finish after the corrected action.",
      "Copilot updates itself, so the CLI that runs may be newer than the one tested. That reads as an untested version until a real session passes on it.",
    ],
    needs: "~/.copilot/extensions/miadi-steering and enabledFeatureFlags.EXTENSIONS in ~/.copilot/settings.json (the kit's copilot/miadi-steering/install.sh does both)",
  },
  codex: {
    provider: "codex",
    name: "Codex CLI",
    route: "codex_hook_inbox",
    adapter: "miadi-steering (Codex hooks)",
    min_adapter_version: "0.1.0",
    continuation: "PostToolUse additionalContext in the same turn, then Stop decision block when no tool follows",
    idle: "The factory runner's next pass runs codex queue on the thread, and UserPromptSubmit presents the correction. Nothing is typed.",
    self_wakes: false,
    evidence: "codex_rollout",
    tested_on: [{ cli_version: "0.166.0", adapter_version: "0.1.0", at: "2026-11-06", cases: CASES }],
    limits: [
      "The correction reaches the model as developer-role context, because that is what the hook door writes. Its text names the person who sent it and claims no new permission.",
      "A running tool finishes first, so a long tool delays the correction by its own length.",
      "Hooks load at session start and Codex runs them only when trusted, so a session started before the adapter cannot be steered.",
    ],
    needs: "miadi-steering in ~/.codex, its hooks in ~/.codex/hooks.json and trusted in ~/.codex/config.toml (the kit's codex/miadi-steering/install.mjs does all three)",
  },
};

export const adapterOf = (provider: unknown): AdapterSpec | undefined => (typeof provider === "string" && provider in ADAPTERS ? ADAPTERS[provider as SteerableProvider] : undefined);
export const adapterOfRoute = (route: unknown): AdapterSpec | undefined => Object.values(ADAPTERS).find((a) => a.route === route);

const readJson = (path: string): Record<string, any> | null => {
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch {
    return null;
  }
};

function compareVersions(a: string, b: string): number {
  const parts = (v: string) => v.split(/[.-]/).map((x) => Number.parseInt(x, 10) || 0);
  const [x, y] = [parts(a), parts(b)];
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) - (y[i] ?? 0);
  }
  return 0;
}

export interface AdapterProbe {
  home?: string;
  /** The factory's config. */
  factory?: { launchers?: Record<string, { command?: string }> } | null;
}

/** The adapter this host would load into a new session of this provider: its version, or why not. */
export function installedAdapter(provider: SteerableProvider, probe: AdapterProbe = {}): { version: string | null; missing?: string } {
  const home = probe.home ?? homedir();
  if (provider === "claude") {
    const cache = join(home, ".claude/plugins/cache");
    const settings = readJson(join(home, ".claude/settings.json"));
    const enabled = Object.entries((settings?.enabledPlugins ?? {}) as Record<string, unknown>).some(([k, v]) => k.startsWith("miadi-session-observability@") && v === true);
    if (!enabled) return { version: null, missing: "miadi-session-observability is not enabled in ~/.claude/settings.json" };
    const versions: string[] = [];
    try {
      for (const market of readdirSync(cache)) {
        const dir = join(cache, market, "miadi-session-observability");
        if (!existsSync(dir)) continue;
        for (const v of readdirSync(dir)) if (existsSync(join(dir, v, "hooks/steering_inbox.mjs"))) versions.push(v);
      }
    } catch {
      // No plugin cache: the plugin is not installed.
    }
    const top = versions.sort(compareVersions).at(-1);
    return top ? { version: top } : { version: null, missing: "no cached miadi-session-observability carries the steering hook" };
  }
  if (provider === "pi") {
    const settings = readJson(join(home, ".pi/agent/settings.json"));
    for (const pkg of (settings?.packages ?? []) as unknown[]) {
      const source = typeof pkg === "string" ? pkg : (pkg as { source?: string })?.source;
      if (typeof source !== "string") continue;
      // A published package lives in Pi's own npm folder, a checkout at its path.
      const name = source.startsWith("npm:") ? source.slice(4).replace(/(.)@[^/]*$/, "$1") : null;
      const manifest = readJson(join(name ? join(home, ".pi/agent/npm/node_modules", name) : source, "package.json"));
      if (((manifest?.pi?.extensions ?? []) as string[]).some((e) => e.includes("steering-inbox"))) return { version: String(manifest!.version) };
    }
    return { version: null, missing: "no package in ~/.pi/agent/settings.json carries the steering extension" };
  }
  if (provider === "copilot") {
    const copilotHome = process.env.COPILOT_HOME || join(home, ".copilot");
    const manifest = readJson(join(copilotHome, "extensions/miadi-steering/package.json"));
    if (!manifest) return { version: null, missing: "~/.copilot/extensions/miadi-steering is not installed" };
    // Copilot loads extensions only under this flag. --experimental also turns it on, and stays on for every later session.
    const settings = readJson(join(copilotHome, "settings.json"));
    if (settings?.enabledFeatureFlags?.EXTENSIONS !== true && settings?.experimental !== true) return { version: String(manifest.version), missing: "~/.copilot/settings.json does not enable EXTENSIONS, so Copilot would not load the extension" };
    return { version: String(manifest.version) };
  }
  const codexHome = process.env.CODEX_HOME || join(home, ".codex");
  const hooks = readJson(join(codexHome, "hooks.json"));
  if (!JSON.stringify(hooks?.hooks ?? {}).includes("miadi-steering/steering_inbox.sh")) return { version: null, missing: "the steering hooks are not in ~/.codex/hooks.json" };
  const version = readJson(join(codexHome, "miadi-steering/package.json"))?.version;
  if (!version) return { version: null, missing: "~/.codex/miadi-steering is not installed" };
  // install.mjs recorded the hash Codex itself gave for each hook; the config must still trust that exact hash.
  const trusted = Object.entries((readJson(join(codexHome, "miadi-steering/trusted.json")) ?? {}) as Record<string, string>);
  let config = "";
  try {
    config = readFileSync(join(codexHome, "config.toml"), "utf8");
  } catch {
    // No config: nothing trusted.
  }
  const held = trusted.filter(([key, hash]) => config.includes(`[hooks.state.${JSON.stringify(key)}]\ntrusted_hash = ${JSON.stringify(hash)}`));
  if (trusted.length < 5 || held.length < trusted.length) return { version: String(version), missing: "Codex does not trust the steering hooks as they stand, and it runs no untrusted hook" };
  return { version: String(version) };
}

export interface SteeringSupport {
  contract: string;
  provider: string;
  steerable: boolean;
  /** same_turn: a working agent's model reads it at its next continuation. none: it cannot be steered. */
  level: "same_turn" | "none";
  /** tested: a real session of this CLI version changed its next decision. untested_cli_version: the route exists and this version has not been shown. */
  basis: "tested" | "untested_cli_version" | "no_adapter";
  route?: InboxRoute;
  cli_version?: string | null;
  adapter?: { name: string; version: string | null };
  continuation?: string;
  idle?: string;
  tested_on?: AdapterSpec["tested_on"];
  limits?: string[];
  needs?: string;
  /** Why a new session of this provider would not be steerable. */
  reason?: string;
}

const versionWord = (raw: string | null | undefined): string | null => raw?.match(/\d+\.\d+\.\d+/)?.[0] ?? null;

/** What a new session of this provider on this host can promise, from what is installed and what was tested. */
export function steeringSupport(provider: string, cliVersion: string | null | undefined, probe: AdapterProbe = {}): SteeringSupport {
  const spec = adapterOf(provider);
  if (!spec) {
    return { contract: STEERING_CONTRACT_ID, provider, steerable: false, level: "none", basis: "no_adapter", reason: `No steering adapter exists for provider "${provider}". A session of it cannot be steered.` };
  }
  const version = versionWord(cliVersion);
  const { version: adapterVersion, missing } = installedAdapter(spec.provider, probe);
  const tooOld = adapterVersion && compareVersions(adapterVersion, spec.min_adapter_version) < 0 ? `the adapter is ${adapterVersion}, older than ${spec.min_adapter_version}` : undefined;
  const reason = missing ?? tooOld;
  const tested = version ? spec.tested_on.some((t) => t.cli_version === version) : false;
  return {
    contract: STEERING_CONTRACT_ID,
    provider: spec.provider,
    steerable: !reason,
    level: reason ? "none" : "same_turn",
    basis: reason ? "no_adapter" : tested ? "tested" : "untested_cli_version",
    route: spec.route,
    cli_version: version,
    adapter: { name: spec.adapter, version: adapterVersion },
    continuation: spec.continuation,
    idle: spec.idle,
    tested_on: spec.tested_on,
    limits: spec.limits,
    needs: spec.needs,
    ...(reason ? { reason: `A new ${spec.name} session here could not be steered: ${reason}.` } : {}),
  };
}

/** A provider's steering support as a request's decision shows it, with CLI versions read at most once in five minutes. */
export function runSteering(discover: () => { id: string; version?: string | null }[], probe: () => AdapterProbe): (provider: string) => SteeringSupport {
  let versions: { at: number; found: { id: string; version?: string | null }[] } | undefined;
  return (provider) => {
    if (!versions || Date.now() - versions.at > 300_000) versions = { at: Date.now(), found: discover() };
    return steeringSupport(provider, versions.found.find((p) => p.id === provider)?.version, probe());
  };
}

/** The factory's own config file, for the launchers it would use. */
export function readFactoryConfig(factoryDirectory: string): AdapterProbe["factory"] {
  return readJson(join(factoryDirectory, "factory.json")) as AdapterProbe["factory"];
}
