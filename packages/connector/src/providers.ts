/**
 * Provider capability discovery and selection policy (jgwill/Miadi#893, Phase 1C).
 *
 * The connector never assumes a provider works because a task text names one:
 * it reports what is installed on this host, what sign-in evidence exists (the
 * presence of the provider's own config directory — never its contents), and
 * applies an explicit preference order. Claude Code is never selected silently:
 * it requires an explicit request. When nothing safe is configured the answer
 * is `provider_unavailable` and the mission is left unstarted.
 *
 * No bearer token is read, logged or returned here. Version probes run the
 * provider's own `--version` with a short timeout.
 */
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

export type ProviderId = "codex" | "pi" | "copilot" | "claude";

export interface ProviderSpec {
  id: ProviderId;
  cli: string;
  name: string;
  /** False when a provider may run only on an explicit, authorized request. */
  selectable_by_default: boolean;
  /** Config paths whose existence suggests a sign-in; contents are never read. */
  auth_evidence: string[];
}

/** Preference order when a run request names no provider (jgwill/Miadi#893). */
export const PROVIDERS: ProviderSpec[] = [
  { id: "codex", cli: "codex", name: "Codex CLI", selectable_by_default: true, auth_evidence: [".codex"] },
  { id: "pi", cli: "pi", name: "Pi coding agent", selectable_by_default: true, auth_evidence: [".pi", ".config/pi"] },
  { id: "copilot", cli: "copilot", name: "GitHub Copilot CLI", selectable_by_default: true, auth_evidence: [".copilot"] },
  { id: "claude", cli: "claude", name: "Claude Code", selectable_by_default: false, auth_evidence: [".claude"] },
];

export interface ProviderAvailability {
  id: ProviderId;
  name: string;
  cli: string;
  installed: boolean;
  version?: string;
  auth_evidence: "found" | "none";
  selectable_by_default: boolean;
}

export interface DiscoveryProbe {
  which?: (cli: string) => string | null;
  versionOf?: (cli: string) => string | undefined;
  exists?: (path: string) => boolean;
  home?: string;
}

const defaultWhich = (cli: string): string | null => {
  try {
    return execFileSync("sh", ["-c", `command -v "$1"`, "sh", cli], { encoding: "utf8", timeout: 3000, stdio: ["ignore", "pipe", "ignore"] }).trim() || null;
  } catch {
    return null;
  }
};

const defaultVersionOf = (cli: string): string | undefined => {
  try {
    return execFileSync(cli, ["--version"], { encoding: "utf8", timeout: 5000, stdio: ["ignore", "pipe", "ignore"] }).split("\n")[0]?.trim() || undefined;
  } catch {
    return undefined;
  }
};

export function discoverProviders(probe: DiscoveryProbe = {}, specs: ProviderSpec[] = PROVIDERS): ProviderAvailability[] {
  const which = probe.which ?? defaultWhich;
  const versionOf = probe.versionOf ?? defaultVersionOf;
  const exists = probe.exists ?? existsSync;
  const home = probe.home ?? homedir();
  return specs.map((s) => {
    const installed = which(s.cli) !== null;
    return {
      id: s.id,
      name: s.name,
      cli: s.cli,
      installed,
      ...(installed ? { version: versionOf(s.cli) } : {}),
      auth_evidence: s.auth_evidence.some((p) => exists(join(home, p))) ? "found" : "none",
      selectable_by_default: s.selectable_by_default,
    };
  });
}

export type ProviderResolution =
  | { state: "ok"; provider: ProviderAvailability; explicit: boolean }
  | {
      state: "provider_unknown" | "provider_unavailable" | "provider_needs_explicit_selection";
      message: string;
      available: ProviderAvailability[];
    };

/**
 * Resolve the provider a run will ask the intake for. A requested provider must
 * be known and installed; with no request the first installed provider in the
 * preference order that may be selected by default wins — Claude Code only ever
 * by an explicit request.
 */
export function resolveProvider(requested: string | undefined, found: ProviderAvailability[]): ProviderResolution {
  const installed = found.filter((p) => p.installed);
  if (requested) {
    const spec = PROVIDERS.find((p) => p.id === requested || p.cli === requested);
    if (!spec) {
      return {
        state: "provider_unknown",
        message: `Unknown provider "${requested}". Known: ${PROVIDERS.map((p) => p.id).join(", ")}.`,
        available: installed,
      };
    }
    const avail = found.find((p) => p.id === spec.id)!;
    if (!avail.installed) {
      return {
        state: "provider_unavailable",
        message: `${avail.name} is not installed on the connector host. The mission is left unstarted; name an available provider or install this one.`,
        available: installed,
      };
    }
    return { state: "ok", provider: avail, explicit: true };
  }
  const first = PROVIDERS.map((s) => found.find((p) => p.id === s.id)!).find((p) => p.installed && p.selectable_by_default);
  if (first) return { state: "ok", provider: first, explicit: false };
  if (installed.length) {
    return {
      state: "provider_needs_explicit_selection",
      message: `Only providers that need an explicit request are installed (${installed.map((p) => p.id).join(", ")}). Name one in the request; none is chosen silently.`,
      available: installed,
    };
  }
  return { state: "provider_unavailable", message: "No agent provider is installed on the connector host.", available: [] };
}

export type RouterPreflight =
  | { state: "unconfigured"; note: string }
  | { state: "reachable"; url: string }
  | { state: "router_unavailable"; url: string; message: string };

/**
 * The read-only Jev routing preflight (jgwill/Miadi#893, section E): is a Jev
 * decision-aide endpoint configured and reachable from this host? Nothing is
 * sent but a health probe; no key is read here and no source text ever leaves.
 */
export async function routerPreflight(
  env: NodeJS.ProcessEnv = process.env,
  fetchImpl: typeof fetch = fetch,
): Promise<RouterPreflight> {
  const url = (env.MIADI_JEV_URL ?? "").replace(/\/$/, "");
  if (!url) {
    return {
      state: "unconfigured",
      note: "No MIADI_JEV_URL on the connector host: model/tool routing falls back to the explicit provider policy and the person's choice, never to a silent default.",
    };
  }
  try {
    const res = await fetchImpl(`${url}/health`, { signal: AbortSignal.timeout(5000) });
    if (res.ok) return { state: "reachable", url };
    return { state: "router_unavailable", url, message: `Jev answered ${res.status}; route by the explicit provider policy instead.` };
  } catch (error) {
    return { state: "router_unavailable", url, message: `Jev is not reachable (${error instanceof Error ? error.message : String(error)}); route by the explicit provider policy instead.` };
  }
}
