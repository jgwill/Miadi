/**
 * Which Claude Code model a new mission launches on (jgwill/Miadi#943).
 *
 * - A request that names a model launches on it. A model is a Claude Code model only: a request
 *   for another provider that names one is refused, so a model never moves a mission to a
 *   provider nobody chose.
 * - A request that names none has Jev choose among the permitted models, once, when its brief is
 *   written. Jev sees the task type, the criticality and the candidates: no task text, mission id
 *   or repository. It authorizes nothing and never chooses a provider.
 * - When Jev is unconfigured, down, abstains, answers below the floor or breaks the answer
 *   contract, the launch uses the configured Claude Code model and the receipt says why. It never
 *   falls back to another provider.
 * - Jev knows only the fit notes below about these models. Told only what each model is, it answered
 *   below the floor on every task type (0.37 to 0.74, 2026-11-07); told what each fits, 0.96 to 1.
 *   So the notes carry the judgment, Jev applies them to the task, and its confidence is
 *   uncalibrated. A wrong note is changed here.
 * - A request recorded before this carries no routing mark and launches as it was approved.
 *
 * The brief carries the choice as model= and model_source=. The factory runner passes it as
 * --model and its receipt names the flag. Which model answered is read from the session's own
 * transcript whenever someone asks (firstModelInTranscript, mission_status): that is the proof,
 * and a session slow to answer is only not known yet.
 */
import { closeSync, openSync, readFileSync, readSync } from "node:fs";
import { join } from "node:path";
import {
  configuredModel,
  jevAdapter,
  modelPreflight,
  type Criticality,
  type JevAdapter,
  type ModelCandidate,
  type TaskType,
} from "./model-preflight.js";
import { discoverProviders, jevConfigOf, PROVIDERS, type DiscoveryProbe, type ProviderAvailability, type ProviderId } from "./providers.js";
import { factoryDir } from "./queue-state.js";
import type { ConnectorRecord } from "./records.js";
import { versionOf } from "./revisions.js";

export const MODEL_ROUTING_CONTRACT = "miadi.claude_model_routing";
/** The body mark of a request whose model Jev chooses when its brief is written. */
export const JEV_WITHIN_CLAUDE = "jev_within_claude";
/** Jev answered in 239 to 1321 ms when measured. A person pressing Approve waits at most this, and then the configured model launches. */
const ROUTING_TIMEOUT_MS = 8_000;
/** Typed into a shell by the factory runner, so one plain word. The runner checks it again. */
export const MODEL_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/;

export interface ClaudeModel {
  id: string;
  /** What the alias named when it was checked; the runner's receipt says what it names now. */
  resolves_to: string;
  /** What Jev reads: which task this model fits. The Factory's reading of Anthropic's model descriptions, not a measurement. */
  capability_note: string;
}

/** Each answered a real prompt under `--model <id>` and under its full name. */
export const CLAUDE_MODELS: readonly ClaudeModel[] = [
  { id: "opus", resolves_to: "claude-opus-5-5", capability_note: "The fit for a file_relevance task, which needs high recall, and for a review task at normal criticality." },
  { id: "sonnet", resolves_to: "claude-sonnet-5-5", capability_note: "The fit for an implementation task at normal criticality." },
  { id: "haiku", resolves_to: "claude-haiku-5-5", capability_note: "The cheapest model; it misses files on wide searches, so it fits none of these task types unless a task is trivially narrow." },
  { id: "fable", resolves_to: "claude-fable-5-1", capability_note: "The fit for an architecture_refactor task and for any security_critical task: the most capable model." },
];

/** A run under one name proves that name on that host that day, and says nothing of a sign-in elsewhere. */
export const CLAUDE_MODELS_VERIFIED = {
  on: "2026-11-07",
  cli: "2.1.319",
  how: "claude -p <prompt> --model <name> --output-format json: modelUsage named the model that answered; an unknown name failed with exit 1",
};

export interface ClaudeModelConfig {
  /** The names a request may use and Jev may choose among (factory.json claudeModels; default: CLAUDE_MODELS), always with the fallback. */
  permitted: string[];
  /** The fallback: factory.json claudeDefaultModel, else Claude Code's own setting when the list allows it, else the first listed, else none. */
  configured: string | null;
}

const plainName = (v: unknown): string | null => (typeof v === "string" && MODEL_NAME.test(v) ? v : null);

export function claudeModelConfig(dir: string = factoryDir(), modelOf: (p: ProviderId) => string | null = (p) => configuredModel(p)): ClaudeModelConfig {
  let file: Record<string, unknown> = {};
  try {
    file = JSON.parse(readFileSync(join(dir, "factory.json"), "utf8"));
  } catch {
    file = {};
  }
  const listed = Array.isArray(file.claudeModels) ? file.claudeModels.map(plainName).filter((m): m is string => Boolean(m)) : [];
  const base = listed.length ? listed : CLAUDE_MODELS.map((m) => m.id);
  // A setting that is not one plain word (opus[1m]) is left to Claude Code, which reads it itself. A list that leaves the setting out wins over it.
  const setting = plainName(modelOf("claude"));
  const configured = plainName(file.claudeDefaultModel) ?? (setting && (!listed.length || isPermittedModel(setting, listed)) ? setting : (listed[0] ?? null));
  return { permitted: configured && !isPermittedModel(configured, base) ? [configured, ...base] : base, configured };
}

/** A permitted name, or the full name of a permitted alias. */
export function isPermittedModel(model: string, permitted: string[]): boolean {
  return permitted.includes(model) || CLAUDE_MODELS.some((m) => m.resolves_to === model && permitted.includes(m.id));
}

export type ModelPlan = { fields: Record<string, string> } | { refusal: { code: "model_provider_mismatch" | "model_not_permitted"; message: string; permitted: string[] } };

/** What a request records about its model, or why it may not be recorded. */
export function modelPlan(provider: string | null | undefined, model: string | null | undefined, permitted: string[]): ModelPlan {
  if (model) {
    if (provider !== "claude") {
      return { refusal: { code: "model_provider_mismatch", message: `${model} is a Claude Code model and this request runs on ${provider ?? "no provider"}. Nothing was recorded; remove the model or run it on claude.`, permitted } };
    }
    if (!isPermittedModel(model, permitted)) {
      return { refusal: { code: "model_not_permitted", message: `${model} is not a permitted Claude Code model on this host (${permitted.join(", ")}). Nothing was recorded.`, permitted } };
    }
    return { fields: { model } };
  }
  return { fields: provider === "claude" ? { model_routing: JEV_WITHIN_CLAUDE } : {} };
}

/** One candidate per permitted model, the configured one first: Jev's options, and the preflight's. */
export function claudeModelCandidates(found: ProviderAvailability[], config: ClaudeModelConfig, base?: Pick<ModelCandidate, "eligible" | "policy_reason">): ModelCandidate[] {
  const a = found.find((p) => p.id === "claude");
  const installed = Boolean(a?.installed);
  const auth = a?.auth_evidence === "found" ? "config_dir_only" : "none";
  // A configured full name stands for its alias, so one model is not offered twice.
  const sameModel = (name: string) => CLAUDE_MODELS.find((m) => m.id === name)?.resolves_to === config.configured;
  const names = [...new Set([...(config.configured ? [config.configured] : []), ...config.permitted.filter((name) => !sameModel(name))])];
  return names.map((model) => {
    let eligible = base?.eligible ?? true;
    let reason = base?.policy_reason ?? "Installed, with sign-in evidence (config directory only; quota unknown).";
    if (!installed) [eligible, reason] = [false, "Not installed on the connector host."];
    else if (auth === "none") [eligible, reason] = [false, "No sign-in evidence on this host."];
    const note = CLAUDE_MODELS.find((m) => m.id === model || m.resolves_to === model)?.capability_note;
    return {
      option: `claude:${model}`,
      provider: "claude",
      model_id: model,
      model_id_source: model === config.configured ? "configured_default" : "permitted",
      ...(note ? { capability_note: note } : {}),
      installed,
      ...(a?.version ? { version: a.version } : {}),
      auth,
      quota: "unknown",
      eligible,
      policy_reason: reason,
    } satisfies ModelCandidate;
  });
}

export type ModelSource = "request" | "jev" | "configured_fallback" | "cli_default" | "existing_session" | "unavailable";

export interface ModelRouting {
  contract: typeof MODEL_ROUTING_CONTRACT;
  version: 1;
  decided_for: { record: string; version: number };
  provider: "claude";
  /** What the launch passes as --model. null: no flag, Claude Code's own default. */
  model: string | null;
  /** request: the request named it. configured_fallback and cli_default: Jev did not choose, and fallback_reasons says why. existing_session: the session keeps its model. unavailable: nothing launches, and why says so. */
  source: ModelSource;
  why?: string;
  fallback_reasons?: string[];
  task?: { type: TaskType; criticality: Criticality };
  eligible?: string[];
  decider?: Record<string, unknown>;
  authorizes: false;
}

export interface ModelRoutingDeps {
  /** A decider for tests. Absent, the environment's Jev key decides. */
  adapter?: JevAdapter;
  env?: NodeJS.ProcessEnv;
  fetchImpl?: typeof fetch;
  providersProbe?: DiscoveryProbe;
  modelOf?: (p: ProviderId) => string | null;
  factoryDir?: string;
}

const taskOf = (b: Record<string, unknown>): { type: TaskType; criticality: Criticality } => ({
  type: (typeof b.task_type === "string" ? b.task_type : "implementation") as TaskType,
  criticality: (typeof b.criticality === "string" ? b.criticality : "normal") as Criticality,
});

/**
 * The model of one mission's launch, or null when this mission's model is not routed: another
 * provider, or a request recorded before routing. Asked at most once for a version: a brief written
 * again for it (a rerun) keeps the answer, because a lost answer may already have been charged.
 */
export async function routeModel(record: ConnectorRecord, opts: { existingSession: boolean }, deps: ModelRoutingDeps = {}): Promise<ModelRouting | null> {
  const b = (record.body ?? {}) as Record<string, unknown>;
  const version = versionOf(record);
  const base = { contract: MODEL_ROUTING_CONTRACT as typeof MODEL_ROUTING_CONTRACT, version: 1 as const, decided_for: { record: record.id, version }, provider: "claude" as const, authorizes: false as const };
  const explicit = typeof b.model === "string" && b.model ? b.model : null;
  if (!explicit && b.model_routing !== JEV_WITHIN_CLAUDE) return null;
  if (opts.existingSession) return { ...base, model: null, source: "existing_session" };
  // The request was checked when it was made. A launch is checked again, because nothing stands in for Claude Code.
  const found = discoverProviders(deps.providersProbe, PROVIDERS.filter((p) => p.id === "claude"));
  const missing = !found[0]?.installed ? "is not installed" : found[0].auth_evidence !== "found" ? "shows no sign-in" : null;
  if (missing) return { ...base, model: null, source: "unavailable", why: `Claude Code ${missing} on the connector host` };
  if (explicit) return { ...base, model: explicit, source: "request" };
  const prior = (record.completion_receipt as { model_routing?: ModelRouting } | undefined)?.model_routing;
  if (prior?.decided_for?.record === record.id && prior.decided_for.version === version && prior.source !== "unavailable" && prior.source !== "existing_session") return prior;

  const config = claudeModelConfig(deps.factoryDir ?? factoryDir(), deps.modelOf);
  const candidates = claudeModelCandidates(found, config);
  const task = taskOf(b);
  const jev = deps.adapter ? null : jevConfigOf(deps.env ?? process.env);
  const adapter = deps.adapter ?? (jev ? jevAdapter(jev, deps.fetchImpl ?? fetch, ROUTING_TIMEOUT_MS) : undefined);
  const answer = await modelPreflight({
    mission: { id: record.id, resolution: "launch", authorizes_actions: false },
    approved_provider: "claude",
    task: task.type,
    criticality: task.criticality,
    candidates,
    ...(adapter ? { adapter } : { routerWhenAbsent: "router_unconfigured" as const }),
  });
  const chosen = answer.state === "recommended" && answer.decider.router === "answered" ? (answer.recommendation.model_id ?? null) : null;
  const reasons = chosen ? [] : answer.recommendation.abstain_reasons.length ? answer.recommendation.abstain_reasons : [answer.decider.router];
  return {
    ...base,
    model: chosen ?? config.configured,
    source: chosen ? "jev" : config.configured ? "configured_fallback" : "cli_default",
    ...(chosen ? {} : { fallback_reasons: reasons }),
    task,
    eligible: candidates.filter((c) => c.eligible).map((c) => c.model_id!),
    decider: {
      source: answer.decider.source,
      router: answer.decider.router,
      ...(answer.decider.model ? { model: answer.decider.model } : {}),
      calibration: answer.decider.calibration,
      ...(answer.decider.confidence_floor !== undefined ? { confidence_floor: answer.decider.confidence_floor } : {}),
      confidence: answer.recommendation.confidence,
      review_tier: answer.recommendation.review_tier,
      input_hash: answer.input_hash,
      explanation: answer.recommendation.explanation,
      ...(answer.decider.detail ? { detail: answer.decider.detail } : {}),
      ...(answer.evidence.latency_ms !== undefined ? { latency_ms: answer.evidence.latency_ms } : {}),
      // What this call cost and how to find it; the account's balances stay out of a receipt others read.
      ...(answer.evidence.jev_billing ? { billing: { credits_charged: answer.evidence.jev_billing.credits_charged, run_id: answer.evidence.jev_billing.run_id } } : {}),
    },
  };
}

/** What the brief carries. */
export function modelAttributes(routing: ModelRouting | null): Record<string, string> {
  if (!routing || routing.source === "existing_session" || routing.source === "unavailable") return {};
  return { ...(routing.model ? { model: routing.model } : {}), model_source: routing.source };
}

const TRANSCRIPT_HEAD_BYTES = 4 * 1024 * 1024;

/**
 * The model that first answered in a session's own transcript, or null when none has yet. A launched
 * session's id is its own, so anything answering in it is this launch. "<synthetic>" is Claude Code's
 * own line, and a sidechain is a subagent: neither is the session's model.
 */
export function firstModelInTranscript(path: string): string | null {
  let head: string;
  try {
    const fd = openSync(path, "r");
    try {
      const buf = Buffer.alloc(TRANSCRIPT_HEAD_BYTES);
      head = buf.subarray(0, readSync(fd, buf, 0, TRANSCRIPT_HEAD_BYTES, 0)).toString("utf8");
    } finally {
      closeSync(fd);
    }
  } catch {
    return null;
  }
  for (const line of head.split("\n")) {
    if (!line.includes('"assistant"')) continue;
    let r: { type?: string; isSidechain?: boolean; message?: { model?: unknown } };
    try {
      r = JSON.parse(line);
    } catch {
      continue;
    }
    const model = r.type === "assistant" && !r.isSidechain ? r.message?.model : undefined;
    if (typeof model === "string" && model && model !== "<synthetic>") return model;
  }
  return null;
}

/** Whether a model answered under a name: the name itself, or the alias of its family (opus answers as claude-opus-5-5). */
export function modelMatches(requested: string, observed: string): boolean {
  return observed === requested || observed.startsWith(`claude-${requested}-`);
}
