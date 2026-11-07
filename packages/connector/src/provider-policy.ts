/**
 * Codex runs only on its requester's own choice for that one mission (jgwill/Miadi#926).
 *
 * The assistant that asks (ChatGPT or any MCP client) may name provider "codex", but that
 * name is the caller's, not the person's. The connector cannot read the chat, so it never
 * treats the provider field as the person's choice. Codex is authorized for a run only by:
 *
 * - a `provider_choice` record the requester made themself on the request's approval page,
 *   a browser form signed in with their own Miadi person token, outside the MCP channel
 *   (an OAuth client never holds the person token). The choice is bound to the request id,
 *   its version and its content hash, and must be fresh (CHOICE_TTL_MS) when the request
 *   is approved. A revision makes it stale. It covers that mission only;
 * - or the requester's own provider policy, set by them on the connector's /providers page,
 *   saying Codex may be named for their requests without a per-mission choice.
 *
 * A generic approval (page or card), the caller's provider field, the host's preference
 * order, a Jev recommendation, and a choice made by anyone other than the requester
 * authorize nothing. Other providers keep their regular policy (jgwill/Miadi#893, #913).
 * The check runs when a request is made or revised, when it is approved, when its brief
 * is written (approval and every rerun), and the factory runner checks the brief again
 * before it launches anything.
 */
import type { ConnectorRecord } from "./records.js";
import { contentHash, versionOf } from "./revisions.js";

/** Providers a request may name only with the requester's own per-mission choice. */
export const CHOICE_PROVIDERS: readonly string[] = ["codex"];

export const CODEX_POLICIES = ["per_mission_choice", "selectable"] as const;
export type CodexPolicy = (typeof CODEX_POLICIES)[number];
export const DEFAULT_CODEX_POLICY: CodexPolicy = "per_mission_choice";

/** How long a per-mission choice stays good for the approval that follows it. */
export const CHOICE_TTL_MS = 24 * 60 * 60 * 1000;

export function needsPersonChoice(provider: string | null | undefined): boolean {
  return typeof provider === "string" && CHOICE_PROVIDERS.includes(provider);
}

/** Whether a person id may make a choice or set a policy: a person, never a service token. */
export function isPersonId(personId: string | undefined): boolean {
  return typeof personId === "string" && personId.length > 0 && !personId.startsWith("system:");
}

/** What may stand in for naming a provider. Codex never does: it runs only on a choice for one mission or an explicit policy (jgwill/Miadi#926). */
export const DEFAULT_PROVIDERS: readonly string[] = ["claude", "pi", "copilot"];

/** The value a person picks on /providers to mean no default of their own, whatever the operator set. */
export const HOST_ORDER = "host_order";

export interface ProviderPolicy {
  person_id: string;
  codex: CodexPolicy;
  source: "default" | "person";
  record?: string;
  set_at?: string;
  /** The provider a request of theirs runs on when it names none (jgwill/Miadi#942). Absent: Claude Code, the Factory's default (jgwill/Miadi#943). */
  default_provider?: string;
  /** Who said so: the person on /providers, or the operator's factory.json for this person. */
  default_provider_source?: "person" | "host_config";
}

/** A person's provider policy: the latest one they set themself, else the default. */
export function providerPolicyOf(records: ConnectorRecord[], personId: string, hostDefaults?: Record<string, string> | null): ProviderPolicy {
  let latest: ConnectorRecord | undefined;
  let chosenDefault: string | undefined;
  for (const r of records) {
    if (r.kind !== "provider_policy" || r.actor.person_id !== personId || !isPersonId(r.actor.person_id)) continue;
    const body = r.body as Record<string, unknown>;
    if (!(CODEX_POLICIES as readonly string[]).includes(String(body.codex))) continue;
    latest = r;
    chosenDefault = typeof body.default_provider === "string" && body.default_provider ? body.default_provider : chosenDefault;
  }
  const hostDefault = hostDefaults?.[personId];
  const default_provider = chosenDefault === HOST_ORDER ? undefined : (chosenDefault ?? hostDefault);
  const defaults = default_provider && DEFAULT_PROVIDERS.includes(default_provider) ? { default_provider, default_provider_source: (chosenDefault ? "person" : "host_config") as "person" | "host_config" } : {};
  if (!latest) return { person_id: personId, codex: DEFAULT_CODEX_POLICY, source: "default", ...defaults };
  return { person_id: personId, codex: (latest.body as { codex: CodexPolicy }).codex, source: "person", record: latest.id, set_at: latest.created_at, ...defaults };
}

export interface ProviderChoiceView {
  record: string;
  provider: string;
  by: { person_id: string; name: string };
  at: string;
  version: number;
  content_hash: string;
  via?: string;
}

export type AuthorizationState = "not_required" | "person_choice" | "policy_selectable" | "needs_person_choice";

export interface ProviderAuthorization {
  state: AuthorizationState;
  authorized: boolean;
  /** The provider the run would launch with (the resolved one), or null when the runner's default applies. */
  provider: string | null;
  /** The provider field as the caller wrote it: evidence of what was asked, never of who chose it. */
  requested: string | null;
  requester: { person_id: string; name: string; client?: string };
  policy: { codex: CodexPolicy; source: ProviderPolicy["source"]; record?: string; set_at?: string };
  choice?: ProviderChoiceView;
  /** Choices recorded for this request that do not bind it (another version, another person, too old). */
  not_binding?: Array<{ record: string; why: string }>;
  explanation: string;
}

function str(v: unknown): string | null {
  return typeof v === "string" && v ? v : null;
}

/**
 * Whether the provider a request names may launch, and why. Pure: the ledger is read,
 * nothing is written. `requireFresh` (the approval) also refuses a choice older than
 * CHOICE_TTL_MS; the brief written for an approved request checks the binding only.
 */
export function authorizeProvider(
  record: ConnectorRecord,
  records: ConnectorRecord[],
  opts: { now?: number; requireFresh?: boolean } = {},
): ProviderAuthorization {
  const body = (record.body ?? {}) as Record<string, unknown>;
  const requested = str(body.provider);
  const provider = str(body.resolved_provider) ?? requested;
  const requester = {
    person_id: record.actor.person_id,
    name: record.actor.name,
    ...(record.actor.client_name ? { client: record.actor.client_name } : {}),
  };
  const policy = providerPolicyOf(records, record.actor.person_id);
  const policyView = { codex: policy.codex, source: policy.source, ...(policy.record ? { record: policy.record, set_at: policy.set_at } : {}) };
  const base = { provider, requested, requester, policy: policyView };

  if (!needsPersonChoice(provider)) {
    return {
      ...base,
      state: "not_required",
      authorized: true,
      explanation: provider
        ? `${provider} needs no per-mission choice; it was ${requested ? "named in the request" : "the default provider"} and verified installed.`
        : "No provider is named: the factory runner's configured default launches, and the runner never starts Codex for a connector brief without the brief's own authorization.",
    };
  }

  if (policy.codex === "selectable" && isPersonId(record.actor.person_id)) {
    return {
      ...base,
      state: "policy_selectable",
      authorized: true,
      explanation: `${record.actor.name}'s own provider policy (set ${policy.set_at}) lets their requests name Codex without a per-mission choice. They can change it on the connector's providers page.`,
    };
  }

  const now = opts.now ?? Date.now();
  const version = versionOf(record);
  const hash = contentHash(record);
  const notBinding: Array<{ record: string; why: string }> = [];
  let choice: ConnectorRecord | undefined;
  for (const r of records) {
    if (r.kind !== "provider_choice") continue;
    const b = (r.body ?? {}) as Record<string, unknown>;
    if (b.request_id !== record.id) continue;
    const why =
      b.provider !== provider
        ? `it chose ${String(b.provider)}, not ${provider}`
        : r.actor.person_id !== record.actor.person_id || !isPersonId(r.actor.person_id)
          ? `${r.actor.name} is not the requester`
          : b.version !== version || b.content_hash !== hash
            ? `it was made for version ${String(b.version)}; the request is at version ${version}`
            : opts.requireFresh && now - Date.parse(r.created_at) > CHOICE_TTL_MS
              ? `it is older than ${CHOICE_TTL_MS / 3_600_000} hours`
              : null;
    if (why) notBinding.push({ record: r.id, why });
    else choice = r;
  }
  const extra = notBinding.length ? { not_binding: notBinding } : {};
  if (choice) {
    const b = choice.body as Record<string, unknown>;
    return {
      ...base,
      ...extra,
      state: "person_choice",
      authorized: true,
      choice: {
        record: choice.id,
        provider: String(b.provider),
        by: { person_id: choice.actor.person_id, name: choice.actor.name },
        at: choice.created_at,
        version: Number(b.version),
        content_hash: String(b.content_hash),
        ...(choice.actor.client_id ? { via: choice.actor.client_id } : {}),
      },
      explanation: `${choice.actor.name} chose Codex for this mission (version ${version}) on its approval page at ${choice.created_at}. The choice covers this mission only.`,
    };
  }
  if (!isPersonId(record.actor.person_id)) {
    return {
      ...base,
      ...extra,
      state: "needs_person_choice",
      authorized: false,
      explanation: `The request names Codex and was made with a service token (${record.actor.name}). Only a person chooses Codex, for a request of their own, so this request cannot run Codex. Name another provider.`,
    };
  }
  return {
    ...base,
    ...extra,
    state: "needs_person_choice",
    authorized: false,
    explanation: `The request names Codex${requester.client ? `, asked through ${requester.client}` : ""}. Codex runs only when ${record.actor.name} chooses it for this mission on its approval page; approving the request, on the page or on a card, does not choose it. Name another provider to run without that step.`,
  };
}

/** The authorization as the brief carries it to the factory runner: attributes it checks before launching. */
export function briefAttributes(a: ProviderAuthorization): Record<string, string> {
  if (!needsPersonChoice(a.provider)) return {};
  if (a.state === "person_choice" && a.choice) return { provider_authorization: "person_choice", provider_choice: a.choice.record };
  if (a.state === "policy_selectable" && a.policy.record) return { provider_authorization: "policy_selectable", provider_policy: a.policy.record };
  return {};
}

/** The authorization as a receipt keeps it: no body text, only who, what and which record. */
export function authorizationReceipt(a: ProviderAuthorization): Record<string, unknown> {
  return {
    state: a.state,
    authorized: a.authorized,
    provider: a.provider,
    requested: a.requested,
    requester: a.requester,
    policy: a.policy,
    ...(a.choice ? { choice: a.choice } : {}),
  };
}
