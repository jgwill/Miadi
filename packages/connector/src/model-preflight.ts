/**
 * Mission model-choice preflight (jgwill/Miadi#913 C): a typed, versioned,
 * read-only answer to "which provider and model fits this mission's task, and
 * how do we know?" — never an authorization.
 *
 * - Policy is deterministic and decided here, not by Jev: the approved provider
 *   is kept (no switching without a person), only Claude Code runs unnamed, an
 *   uninstalled or sign-in-less provider is ineligible, and a reported launch on
 *   another provider fails closed as provider_mismatch before anything is asked.
 * - Codex is eligible only with its requester's own choice for the mission or
 *   their own policy (provider-policy.ts, jgwill/Miadi#926); a reported Codex
 *   launch without either fails closed as provider_not_authorized.
 * - Jev is consulted only when the caller asks (consult_jev) and the connector's
 *   environment holds a Jev key. The state sent holds the task type, the
 *   criticality and the candidates: no task text, mission id, repository name or
 *   source. Its answer is advisory: below the confidence floor, choosing an
 *   ineligible option, or failing the answer contract, the preflight abstains.
 * - Every answer says where its choice came from: jev, static_fallback or
 *   synthetic_fixture, and Jev's confidence is marked uncalibrated: no calibration
 *   set exists yet for this question.
 *
 * The request and answer checks follow lane-check's decider (smcraft
 * examples/decision-gate/lane-check/lib/decider.mjs, revision R9), reduced to
 * the choice questions asked here.
 */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { PROVIDERS, type JevConfig, type ProviderAvailability, type ProviderId } from "./providers.js";
import { needsPersonChoice, type ProviderAuthorization } from "./provider-policy.js";

export const PREFLIGHT_CONTRACT = "miadi.mission_model_preflight";
export const PREFLIGHT_VERSION = 1;
/** Below this, a Jev choice is not acted on (the ≥0.8 practice of jgwill/Miadi#770). */
export const JEV_CONFIDENCE_FLOOR = 0.8;
export const JEV_MODEL = "jev-latest";
const SUM_TOLERANCE = 0.025;

export const TASK_TYPES = ["file_relevance", "architecture_refactor", "implementation", "review"] as const;
export type TaskType = (typeof TASK_TYPES)[number];
export const CRITICALITIES = ["normal", "security_critical"] as const;
export type Criticality = (typeof CRITICALITIES)[number];
export const REVIEW_TIERS = ["standard", "stronger_reviewer", "human"] as const;
export type ReviewTier = (typeof REVIEW_TIERS)[number];

export interface ModelCandidate {
  /** provider, or provider:model when a model is known; the option Jev is asked to choose. */
  option: string;
  provider: ProviderId;
  /** A concrete model id when the host shows one, else null. */
  model_id: string | null;
  /** configured_default: the provider's own config names it; it is not proof of what a launch will use. permitted: on this host's list of Claude Code models (claude-models.ts). */
  model_id_source: "configured_default" | "permitted" | "fixture" | "unknown";
  /** What is known of the model's strength, with its source; absent on a live host, where nothing is measured yet. */
  capability_note?: string;
  installed: boolean;
  version?: string;
  /** Config-directory evidence only: never a verified sign-in. */
  auth: "config_dir_only" | "none";
  quota: "unknown";
  eligible: boolean;
  policy_reason: string;
}

export interface LaunchEvidence {
  provider: ProviderId;
  model?: string;
  /** What shows it (a process line, a pane header); reported by the caller, not checked by the connector. */
  evidence: string;
}

export type PreflightState = "recommended" | "abstained" | "provider_mismatch" | "provider_not_authorized";
export type DeciderSource = "jev" | "static_fallback" | "synthetic_fixture";
export type RouterState = "answered" | "not_requested" | "router_unconfigured" | "router_unavailable" | "invalid_answer";

export interface ModelPreflight {
  contract: typeof PREFLIGHT_CONTRACT;
  version: typeof PREFLIGHT_VERSION;
  state: PreflightState;
  mission: { id: string; resolution: string; authorizes_actions: boolean; primary_issue?: string };
  /** sha256 of the decision state (what Jev sees or would see), for audit and replay. */
  input_hash: string;
  task: { type: TaskType; criticality: Criticality };
  approved_provider: ProviderId | null;
  /** approved: the request was approved with this provider. requested: it is not approved (yet); the provider is only asked for. */
  provider_basis: "approved" | "requested";
  candidates: ModelCandidate[];
  /** Whether the mission's provider is authorized and by whom (jgwill/Miadi#926). */
  provider_authorization?: Record<string, unknown>;
  decider: {
    source: DeciderSource;
    router: RouterState;
    model?: string;
    calibration: "uncalibrated" | "not_applicable";
    confidence_floor?: number;
    derivation: string;
    detail?: string;
  };
  recommendation: {
    provider?: ProviderId;
    model_id?: string | null;
    confidence: number | null;
    probabilities?: Record<string, number>;
    review_tier: ReviewTier;
    explanation: string;
    abstain_reasons: string[];
  };
  evidence: { latency_ms?: number; jev_billing?: Record<string, string>; model_cost: "unknown"; quota: "unknown" };
  launch: { approved_provider: ProviderId | null; actual: "unverified" | (LaunchEvidence & { source: "reported" }); mismatch: boolean | null };
  policy: { deterministic: true; authorizes: false; note: string };
  activation_plan?: string[];
}

/** What a decider returns for one request: answers by question id, and what the call cost. */
export interface DeciderAnswer {
  answers: Record<string, unknown>;
  billing?: Record<string, string>;
  latency_ms?: number;
}

export interface JevAdapter {
  source: "jev" | "synthetic_fixture";
  model: string;
  decide(request: JevRequest): Promise<DeciderAnswer>;
}

export interface JevRequest {
  state: Record<string, unknown>;
  model: string;
  questions: Record<string, { type: "choice" | "noul"; instructions: string; criteria: Record<string, string> }>;
}

// ── candidates, by deterministic policy ──

/** The model a provider's own config names, when it names one. Only that key is read. */
export function configuredModel(provider: ProviderId, home = homedir()): string | null {
  try {
    if (provider === "codex") {
      const line = readFileSync(join(home, ".codex", "config.toml"), "utf8").split("\n").find((l) => /^\s*model\s*=/.test(l));
      return line ? (/=\s*"([^"]+)"/.exec(line)?.[1] ?? null) : null;
    }
    if (provider === "claude") {
      const model = JSON.parse(readFileSync(join(home, ".claude", "settings.json"), "utf8"))?.model;
      return typeof model === "string" && model ? model : null;
    }
  } catch {
    return null;
  }
  return null;
}

export function candidatesFor(
  found: ProviderAvailability[],
  approved: ProviderId | null,
  modelOf: (p: ProviderId) => string | null = (p) => configuredModel(p),
  basis: "approved" | "requested" = "approved",
  authorization?: Pick<ProviderAuthorization, "authorized" | "provider" | "requester">,
): ModelCandidate[] {
  return PROVIDERS.map((spec) => {
    const a = found.find((p) => p.id === spec.id);
    const installed = Boolean(a?.installed);
    const auth = a?.auth_evidence === "found" ? "config_dir_only" : "none";
    const model = installed ? modelOf(spec.id) : null;
    let eligible = true;
    let reason = "Installed, with sign-in evidence (config directory only; quota unknown).";
    if (!installed) [eligible, reason] = [false, "Not installed on the connector host."];
    else if (auth === "none") [eligible, reason] = [false, "No sign-in evidence on this host."];
    else if (approved && spec.id !== approved) [eligible, reason] = [false, `Not the ${basis} provider (${approved}); switching needs a person's approval.`];
    else if (!approved && !spec.selectable_by_default) [eligible, reason] = [false, `${spec.name} runs only when a request names it.`];
    else if (needsPersonChoice(spec.id) && !(authorization?.authorized && authorization.provider === spec.id)) {
      [eligible, reason] = [false, `${spec.name} runs only when ${authorization?.requester.name ?? "the requester"} chooses it for this mission, or their own policy allows it (jgwill/Miadi#926).`];
    }
    return {
      option: model ? `${spec.id}:${model}` : spec.id,
      provider: spec.id,
      model_id: model,
      model_id_source: model ? "configured_default" : "unknown",
      installed,
      ...(a?.version ? { version: a.version } : {}),
      auth,
      quota: "unknown",
      eligible,
      policy_reason: reason,
    } satisfies ModelCandidate;
  });
}

/** The least review a task gets, whatever any decider says. Jev may raise it, never lower it. */
export function reviewFloor(task: TaskType, criticality: Criticality): ReviewTier {
  return criticality === "security_critical" || task === "architecture_refactor" ? "stronger_reviewer" : "standard";
}

const tierRank = (t: ReviewTier) => REVIEW_TIERS.indexOf(t);

// ── the Jev request, with nothing private in it ──

export function decisionState(task: TaskType, criticality: Criticality, candidates: ModelCandidate[]): Record<string, unknown> {
  return {
    task: { type: task, criticality },
    candidates: candidates
      .filter((c) => c.installed)
      .map((c) => ({
        option: c.option,
        provider: c.provider,
        model_id: c.model_id,
        model_id_source: c.model_id_source,
        ...(c.capability_note ? { capability_note: c.capability_note } : {}),
        auth: c.auth,
        quota: c.quota,
        eligible: c.eligible,
      })),
    policy: "Only an option with eligible true may be chosen. Choose abstain when no eligible option fits the task with the evidence given.",
  };
}

export function hashState(state: unknown): string {
  return createHash("sha256").update(JSON.stringify(state)).digest("hex");
}

export function buildJevRequest(state: Record<string, unknown>, candidates: ModelCandidate[], model = JEV_MODEL): JevRequest {
  const fit: Record<string, string> = {};
  for (const c of candidates.filter((x) => x.eligible)) {
    const model = c.model_id ? ` with model ${c.model_id}${c.model_id_source === "configured_default" ? " (its configured default)" : ""}` : ", model unknown";
    fit[c.option] = `${c.provider}${model}${c.capability_note ? ` (${c.capability_note})` : ""}; sign-in evidence is a config directory only; quota unknown.`;
  }
  fit.abstain = "No eligible option fits this task type and criticality on the evidence given.";
  return {
    state,
    model,
    questions: {
      fit: {
        type: "choice",
        instructions: "Which option in `candidates` best fits a task of type `task.type` with criticality `task.criticality`? A file-relevance task needs high recall; an architecture or refactor task needs a strong model.",
        criteria: fit,
      },
      review_tier: {
        type: "choice",
        instructions: "What review should the result of this task get before it is merged?",
        criteria: {
          standard: "One reviewer pass is enough.",
          stronger_reviewer: "A stronger model or reviewer must check it: security-relevant files or architecture are involved.",
          human: "A person must review it before anything is merged.",
        },
      },
    },
  };
}

const isUnit = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x) && x >= 0 && x <= 1;

/** A choice answer against its question: the failures, empty when it holds. */
export function checkChoice(criteria: Record<string, string>, answer: any): string[] {
  const out: string[] = [];
  if (!answer || typeof answer !== "object") return ["no answer"];
  if (answer.type !== "choice") out.push(`answered a ${answer.type}, asked a choice`);
  if (!isUnit(answer.confidence)) out.push(`confidence ${answer.confidence} is not within 0 and 1`);
  const keys = Object.keys(criteria);
  const probs = answer.probabilities;
  if (!probs || typeof probs !== "object") return [...out, "no probabilities"];
  const outOfRange = Object.keys(probs).filter((k) => !isUnit(probs[k]));
  if (outOfRange.length) out.push(`probabilities outside 0 and 1: ${outOfRange.join(", ")}`);
  const missing = keys.filter((k) => !(k in probs));
  const extra = Object.keys(probs).filter((k) => !keys.includes(k));
  if (missing.length || extra.length) out.push("probabilities do not cover exactly the declared options");
  const sum = keys.reduce((acc, k) => acc + (isUnit(probs[k]) ? probs[k] : 0), 0);
  if (!missing.length && Math.abs(sum - 1) > SUM_TOLERANCE) out.push(`probabilities sum to ${sum.toFixed(3)}`);
  if (!keys.includes(answer.choice)) out.push(`chose ${answer.choice}, not a declared option`);
  return out;
}

// ── the adapter to the real service ──

/** One call to Jev, never resent: a lost answer may already have been charged. */
export function jevAdapter(config: JevConfig, fetchImpl: typeof fetch = fetch, timeoutMs = 60_000): JevAdapter {
  return {
    source: "jev",
    model: JEV_MODEL,
    async decide(request) {
      const t0 = Date.now();
      const res = await fetchImpl(config.url, {
        method: "POST",
        headers: { authorization: `Bearer ${config.apiKey}`, "content-type": "application/json", accept: "application/json" },
        body: JSON.stringify(request),
        signal: AbortSignal.timeout(timeoutMs),
      });
      const latency_ms = Date.now() - t0;
      const billing: Record<string, string> = {};
      res.headers.forEach((v, k) => {
        if (k.startsWith("x-jev-")) billing[k.slice(6).replace(/-/g, "_")] = v;
      });
      if (!res.ok) throw new Error(`Jev answered ${res.status}${billing.run_id ? ` [run ${billing.run_id}]` : ""}`);
      const body: any = await res.json();
      return { answers: body?.answers ?? {}, billing: { ...(body?.billing ?? {}), ...billing }, latency_ms };
    },
  };
}

// ── the preflight ──

export interface PreflightInput {
  mission: ModelPreflight["mission"];
  approved_provider: ProviderId | null;
  provider_basis?: "approved" | "requested";
  task: TaskType;
  criticality: Criticality;
  candidates: ModelCandidate[];
  /** Whether the mission's provider is authorized, and by whom (jgwill/Miadi#926); shown as given. */
  provider_authorization?: Record<string, unknown> & { authorized?: boolean };
  launch?: LaunchEvidence;
  /** The decider to consult, when the caller asked for one; absent means static fallback only. */
  adapter?: JevAdapter;
  /** Why no adapter: not_requested or router_unconfigured. */
  routerWhenAbsent?: "not_requested" | "router_unconfigured";
}

export const ACTIVATION_PLAN = [
  "Put JEV_AI_API_KEY (or TYPESAFE_API_KEY) in an environment file readable only by the connector's user, never in the repository or the unit file.",
  "Add that file to miadi-connector.service as EnvironmentFile and restart the service.",
  "Call provider_capabilities: router.state must be reachable (GET /v1/models, which runs no inference and is not charged).",
  "Call mission_model_preflight with consult_jev true on one mission. Each such call is charged by Jev; its billing headers come back in evidence.jev_billing.",
];

export async function modelPreflight(input: PreflightInput): Promise<ModelPreflight> {
  const { task, criticality, candidates, approved_provider } = input;
  const state = decisionState(task, criticality, candidates);
  const floor = reviewFloor(task, criticality);
  const eligible = candidates.filter((c) => c.eligible);
  const base = {
    contract: PREFLIGHT_CONTRACT as typeof PREFLIGHT_CONTRACT,
    version: PREFLIGHT_VERSION as typeof PREFLIGHT_VERSION,
    mission: input.mission,
    input_hash: hashState(state),
    task: { type: task, criticality },
    approved_provider,
    provider_basis: input.provider_basis ?? "approved",
    candidates,
    ...(input.provider_authorization ? { provider_authorization: input.provider_authorization } : {}),
    evidence: { model_cost: "unknown" as const, quota: "unknown" as const },
    policy: {
      deterministic: true as const,
      authorizes: false as const,
      note: "A recommendation authorizes nothing. Permissions, provider switching, deployment and spending stay with the approved request and a person's decision.",
    },
  };
  const launch: ModelPreflight["launch"] = input.launch
    ? { approved_provider, actual: { ...input.launch, source: "reported" }, mismatch: approved_provider ? input.launch.provider !== approved_provider : null }
    : { approved_provider, actual: "unverified", mismatch: null };

  // Fail closed before anything is asked or spent.
  if (input.launch && needsPersonChoice(input.launch.provider) && !(input.provider_authorization?.authorized && approved_provider === input.launch.provider)) {
    return {
      ...base,
      state: "provider_not_authorized",
      decider: { source: "static_fallback", router: "not_requested", calibration: "not_applicable", derivation: "deterministic policy: Codex launched without its requester's own choice or policy (jgwill/Miadi#926)" },
      recommendation: {
        confidence: null,
        review_tier: floor,
        explanation: `Reported running on ${input.launch.provider}, which no choice of the requester's authorizes for this mission. Nothing proceeds on it; the requester chooses it on the approval page, or the mission runs on another provider.`,
        abstain_reasons: ["provider_not_authorized"],
      },
      launch,
    };
  }
  if (launch.mismatch) {
    return {
      ...base,
      state: "provider_mismatch",
      decider: { source: "static_fallback", router: "not_requested", calibration: "not_applicable", derivation: "deterministic policy: the reported launch is not the approved provider" },
      recommendation: {
        confidence: null,
        review_tier: floor,
        explanation: `${(input.provider_basis ?? "approved") === "approved" ? "Approved" : "Requested (not approved)"} ${approved_provider}, reported running on ${input.launch!.provider}. Nothing proceeds on an unapproved provider; a person re-approves or the launch is corrected.`,
        abstain_reasons: ["provider_mismatch"],
      },
      launch,
    };
  }

  const fallback = (router: RouterState, reasons: string[], detail?: string, extra: Partial<ModelPreflight["evidence"]> = {}): ModelPreflight => {
    const pick = approved_provider ? eligible.find((c) => c.provider === approved_provider) : eligible[0];
    const abstain = [...reasons, ...(pick ? [] : [approved_provider ? "approved_provider_ineligible" : "no_eligible_provider"])];
    return {
      ...base,
      state: pick && !reasons.length ? "recommended" : "abstained",
      decider: {
        source: "static_fallback",
        router,
        calibration: "not_applicable",
        derivation: approved_provider ? `deterministic policy: the ${input.provider_basis ?? "approved"} provider and its configured default model` : "deterministic policy: Claude Code when no provider is named; the others only by name",
        ...(detail ? { detail } : {}),
      },
      recommendation: {
        ...(pick && !reasons.length ? { provider: pick.provider, model_id: pick.model_id } : {}),
        confidence: null,
        review_tier: floor,
        explanation: pick
          ? reasons.length
            ? `The static policy would keep ${pick.option}, but the preflight abstains: ${reasons.join(", ")}.`
            : `${pick.option} by static policy. No task-aware choice was made; its model is the provider's configured default.`
          : `No eligible option: ${candidates.map((c) => `${c.provider} (${c.policy_reason})`).join("; ")}`,
        abstain_reasons: pick && !reasons.length ? [] : abstain,
      },
      evidence: { ...base.evidence, ...extra },
      launch,
      ...(router === "router_unconfigured" ? { activation_plan: ACTIVATION_PLAN } : {}),
    };
  };

  if (!input.adapter) return fallback(input.routerWhenAbsent ?? "not_requested", []);
  if (!eligible.length) return fallback("not_requested", [], "No eligible option, so Jev was not asked.");

  const request = buildJevRequest(state, candidates, input.adapter.model);
  let answer: DeciderAnswer;
  try {
    answer = await input.adapter.decide(request);
  } catch (error) {
    return fallback("router_unavailable", ["jev_unavailable"], error instanceof Error ? error.message : String(error));
  }
  const fitQ = request.questions.fit.criteria;
  const tierQ = request.questions.review_tier.criteria;
  const fit: any = answer.answers.fit;
  const tier: any = answer.answers.review_tier;
  const failures = [...checkChoice(fitQ, fit).map((f) => `fit: ${f}`), ...checkChoice(tierQ, tier).map((f) => `review_tier: ${f}`)];
  const spent = { ...(answer.latency_ms !== undefined ? { latency_ms: answer.latency_ms } : {}), ...(answer.billing && Object.keys(answer.billing).length ? { jev_billing: answer.billing } : {}) };
  if (failures.length) return fallback("invalid_answer", ["jev_invalid_answer"], failures.join("; "), spent);

  const chosen = eligible.find((c) => c.option === fit.choice);
  const reviewTier = tierRank(tier.choice) > tierRank(floor) ? (tier.choice as ReviewTier) : floor;
  const reasons: string[] = [];
  if (fit.choice === "abstain") reasons.push("jev_abstained");
  else if (!chosen) reasons.push("jev_choice_ineligible");
  if (fit.confidence < JEV_CONFIDENCE_FLOOR) reasons.push("jev_low_confidence");
  const recommend = !reasons.length && chosen;
  return {
    ...base,
    state: recommend ? "recommended" : "abstained",
    decider: {
      source: input.adapter.source,
      router: "answered",
      model: input.adapter.model,
      calibration: "uncalibrated",
      confidence_floor: JEV_CONFIDENCE_FLOOR,
      derivation: "Jev chose among the eligible options; the policy decided eligibility and the review floor, and abstains below the confidence floor",
    },
    recommendation: {
      ...(recommend ? { provider: chosen.provider, model_id: chosen.model_id } : {}),
      confidence: fit.confidence,
      probabilities: fit.probabilities,
      review_tier: reviewTier,
      explanation: recommend
        ? `${input.adapter.source === "jev" ? "Jev" : "The synthetic fixture"} chose ${chosen.option} at confidence ${fit.confidence} (uncalibrated); review ${reviewTier}${reviewTier !== tier.choice ? " (the policy floor)" : ""}.`
        : `Abstained: ${reasons.join(", ")}. ${input.adapter.source === "jev" ? "Jev" : "The fixture"} answered ${fit.choice} at confidence ${fit.confidence}.`,
      abstain_reasons: reasons,
    },
    evidence: { ...base.evidence, ...spent },
    launch,
  };
}
