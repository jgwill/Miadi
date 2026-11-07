/**
 * Provider capability discovery and selection policy (jgwill/Miadi#893, Phase 1C).
 *
 * The connector never assumes a provider works because a task text names one:
 * it reports what is installed on this host, what sign-in evidence exists (the
 * presence of the provider's own config directory — never its contents, and never
 * proof of a live sign-in), and applies one default. A request that names no provider
 * runs on Claude Code (jgwill/Miadi#943) and on nothing else: without it the mission
 * is left unstarted. Pi, Copilot and Codex run only when named, and Codex also needs
 * the requester's own choice for that mission (provider-policy.ts, jgwill/Miadi#926).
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

/**
 * Claude Code is what a run request that names no provider launches (jgwill/Miadi#943). Every
 * other provider runs only when a request names it. Codex also needs the requester's own choice
 * for that mission or their own policy (provider-policy.ts, jgwill/Miadi#926).
 */
export const PROVIDERS: ProviderSpec[] = [
  { id: "claude", cli: "claude", name: "Claude Code", selectable_by_default: true, auth_evidence: [".claude"] },
  { id: "codex", cli: "codex", name: "Codex CLI", selectable_by_default: false, auth_evidence: [".codex"] },
  { id: "pi", cli: "pi", name: "Pi coding agent", selectable_by_default: false, auth_evidence: [".pi", ".config/pi"] },
  { id: "copilot", cli: "copilot", name: "GitHub Copilot CLI", selectable_by_default: false, auth_evidence: [".copilot"] },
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
 * be known and installed. With no request it is Claude Code, and a host where Claude
 * Code is missing or shows no sign-in leaves the mission unstarted: no other provider
 * stands in for it. Whether a named Codex may run is provider-policy.ts's answer.
 */
export function resolveProvider(requested: string | undefined, found: ProviderAvailability[], personDefault?: string): ProviderResolution {
  const installed = found.filter((p) => p.installed);
  // A person's own default stands in for naming it, and never silently becomes another provider (jgwill/Miadi#942).
  if (!requested && personDefault) {
    const avail = found.find((p) => p.id === personDefault);
    if (avail?.installed && avail.auth_evidence === "found") return { state: "ok", provider: avail, explicit: false };
    return {
      state: "provider_unavailable",
      message: `Your default provider, ${personDefault}, ${avail?.installed ? "shows no sign-in" : "is not installed"} on the connector host. The mission is left unstarted; name an available provider.`,
      available: installed,
    };
  }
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
  if (first?.auth_evidence === "found") return { state: "ok", provider: first, explicit: false };
  if (first) {
    return {
      state: "provider_unavailable",
      message: `${first.name}, the default provider, shows no sign-in on the connector host. The mission is left unstarted; sign it in or name another provider.`,
      available: installed,
    };
  }
  if (installed.length) {
    return {
      state: "provider_needs_explicit_selection",
      message: `Claude Code, the default provider, is not installed on the connector host, and the others run only by name (${installed.map((p) => p.id).join(", ")}). Name one in the request; none is chosen silently.`,
      available: installed,
    };
  }
  return { state: "provider_unavailable", message: "No agent provider is installed on the connector host.", available: [] };
}

/**
 * Where Jev is reached from this host (jgwill/Miadi#913 C1), by the names
 * smcraft's lane-check decider uses (examples/decision-gate/lane-check,
 * jgwill/Miadi#770): JEV_AI_API_KEY at jev-ai.pro, else TYPESAFE_API_KEY at
 * typesafe.ai, each with an optional base override; MIADI_JEV_URL is kept as a
 * base override. Only the connector's own environment is read, never a file.
 * The key stays in the returned object for the adapter; nothing here prints it.
 */
export interface JevConfig {
  service: string;
  key_name: string;
  base: string;
  url: string;
  models_url: string;
  /** Never serialised: callers pass the config to the adapter, not to an answer. */
  readonly apiKey: string;
}

const JEV_SERVICES = [
  { service: "jev-ai.pro", key: "JEV_AI_API_KEY", baseEnv: "JEV_AI_BASE_URL", base: "https://jev-ai.pro/api" },
  { service: "typesafe.ai", key: "TYPESAFE_API_KEY", baseEnv: "TYPESAFE_BASE_URL", base: "https://api.typesafe.ai" },
];
export const JEV_KEY_NAMES = JEV_SERVICES.map((s) => s.key);

export function jevConfigOf(env: NodeJS.ProcessEnv = process.env): JevConfig | null {
  for (const s of JEV_SERVICES) {
    const apiKey = env[s.key];
    if (!apiKey) continue;
    const base = (env[s.baseEnv] || env.MIADI_JEV_URL || s.base).replace(/\/+$/, "");
    const config = { service: s.service, key_name: s.key, base, url: `${base}/v1/systemone`, models_url: `${base}/v1/models` } as JevConfig;
    Object.defineProperty(config, "apiKey", { value: apiKey, enumerable: false });
    return config;
  }
  return null;
}

export type RouterPreflight =
  | { state: "unconfigured"; note: string }
  | { state: "reachable"; service: string; key_name: string; url: string; models: string[]; note: string }
  | { state: "router_unavailable"; service: string; key_name: string; url: string; message: string };

/**
 * The read-only Jev preflight: is a Jev key in the connector's environment, and
 * does Jev list models for it? GET /v1/models runs no inference and is not
 * charged. Reachable is not a decision: a scored choice comes only from
 * mission_model_preflight with consult_jev. No key value is read into an answer.
 */
export async function routerPreflight(
  env: NodeJS.ProcessEnv = process.env,
  fetchImpl: typeof fetch = fetch,
): Promise<RouterPreflight> {
  const jev = jevConfigOf(env);
  if (!jev) {
    return {
      state: "unconfigured",
      note: `No ${JEV_KEY_NAMES.join(" or ")} in the connector's environment: a launch uses the configured Claude Code model and says so in its receipt.`,
    };
  }
  const where = { service: jev.service, key_name: jev.key_name, url: jev.base };
  try {
    const res = await fetchImpl(jev.models_url, { headers: { authorization: `Bearer ${jev.apiKey}`, accept: "application/json" }, signal: AbortSignal.timeout(5000) });
    if (!res.ok) return { state: "router_unavailable", ...where, message: `Jev answered ${res.status} to the model list; route by the explicit provider policy instead.` };
    const body: any = await res.json().catch(() => ({}));
    const models = Array.isArray(body?.models) ? body.models.map((m: any) => (typeof m === "string" ? m : String(m?.id ?? m?.name ?? ""))).filter(Boolean) : [];
    return { state: "reachable", ...where, models, note: "Jev lists models for this key. That is reachability, not a decision." };
  } catch (error) {
    return { state: "router_unavailable", ...where, message: `Jev is not reachable (${error instanceof Error ? error.message : String(error)}); route by the explicit provider policy instead.` };
  }
}
