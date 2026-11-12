/**
 * Research Participant seats: an assistant from outside Miadi taking part
 * under a seat of its own (jgwill/Miadi#976,
 * `rispecs/research-participant/participant-seat.spec.md`).
 *
 * WHAT A SEAT IS. A person node on the wheel with `being: agent`, role
 * `integration_ai`, and two facts in its metadata: the participation profile
 * it holds and the person who answers for it. It acts in its own name, never
 * as that person (RFC 8693 §1.1: a delegate keeps its own identity).
 *
 * WHAT A GRANT IS. One credential for one connection and environment, bound
 * to a client profile, an audience and an expiry. Every live credential of a
 * seat is grant-bound: a seat's token with no live grant opens nothing.
 *
 * WHERE THE PROVIDER IS NAMED. In `CLIENT_PROFILES` only. A seat, its profile
 * and its records name the client profile by id, so replacing the provider is
 * a new client profile and a new grant.
 *
 * WHERE GRANTS LIVE. `grants.json` beside the credential store, keyed by
 * credential id, so this needs no change to `@medicine-wheel/community-identity`.
 *
 * This module imports nothing from `lib/identity.ts`, which imports it.
 */

import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

export interface ParticipationProfile {
  id: string;
  version: number;
  label: string;
  description: string;
  /** The connector tools a seat holding this profile is shown and may call. */
  tools: string[];
  may_stage_privately: boolean;
  may_propose_work: boolean;
  /** Refused whatever else is granted. */
  never: string[];
}

export type Offering = "orient" | "converse" | "investigate" | "contribute" | "deliver" | "continue";

export interface ClientProfile {
  id: string;
  version: number;
  provider: string;
  label: string;
  transport: ("streamable-http" | "sse")[];
  /** How Miadi accepts this client. A seat signs in through OAuth only: its token is never sent to the connector directly. */
  sign_in: "oauth"[];
  offers: Offering[];
  investigates_with: string[];
  observable: "connector_calls_only";
  limits: string[];
}

export const PARTICIPATION_PROFILES: ParticipationProfile[] = [
  {
    id: "external_research_contributor",
    version: 1,
    label: "External research contributor",
    description:
      "An assistant from outside Miadi that orients in the inquiries it was given, contributes as a conversation goes, delivers results privately with a receipt, and leaves a next step. It proposes work and never runs, publishes or approves it.",
    tools: [
      "get_capabilities",
      "get_participation_context",
      "get_context",
      "search",
      "fetch",
      "get_evidence",
      "read_episode_file",
      "review_versions",
      "list_records",
      "handoff_status",
      "begin_contribution",
      "checkpoint_contribution",
      "get_contribution",
      "deliver_contribution",
      "append_observation",
      "open_inquiry",
      "link_records",
      "record_handoff",
      "update_handoff",
      "propose_work",
      "revise_pending_request",
      "get_run_result",
      "get_request_history",
    ],
    may_stage_privately: true,
    may_propose_work: true,
    never: ["publish", "commit", "push", "open_issue", "steer_session", "approve", "decide_consent", "issue_token", "change_role"],
  },
];

export const CLIENT_PROFILES: ClientProfile[] = [
  {
    id: "perplexity-research",
    version: 1,
    provider: "Perplexity",
    label: "Perplexity research",
    transport: ["streamable-http", "sse"],
    sign_in: ["oauth"],
    offers: ["orient", "converse", "investigate", "contribute", "deliver", "continue"],
    investigates_with: ["web", "academic", "repository"],
    observable: "connector_calls_only",
    limits: [
      "No background worker: it acts only inside a conversation.",
      "A skill loads when the assistant judges its description fits, not on every message.",
      "Its own searches and conversation are not seen by Miadi; what it reports of them is client-reported.",
    ],
  },
];

export const DEFAULT_GRANT_DAYS = 90;
export const MAX_GRANT_DAYS = 90;
export const MAX_AUDIENCE = 50;

export function profileOf(id: string, version?: number): ParticipationProfile | undefined {
  const all = PARTICIPATION_PROFILES.filter((p) => p.id === id);
  return version === undefined ? all.sort((a, b) => b.version - a.version)[0] : all.find((p) => p.version === version);
}

export function clientProfileOf(id: string, version?: number): ClientProfile | undefined {
  const all = CLIENT_PROFILES.filter((p) => p.id === id);
  return version === undefined ? all.sort((a, b) => b.version - a.version)[0] : all.find((p) => p.version === version);
}

// ── the seat, on its node ────────────────────────────────────────────────

export interface SeatMeta {
  participation_profile: { id: string; version: number };
  accountable_person_id: string;
}

/** The seat facts a node's metadata holds, or null for an ordinary person. */
export function seatMetaOf(metadata: Record<string, unknown> | null | undefined): SeatMeta | null {
  const p = metadata?.participation_profile as { id?: unknown; version?: unknown } | undefined;
  if (!p || typeof p.id !== "string" || typeof p.version !== "number") return null;
  const accountable = typeof metadata?.accountable_person_id === "string" ? (metadata.accountable_person_id as string) : "";
  return { participation_profile: { id: p.id, version: p.version }, accountable_person_id: accountable };
}

export function seatMetaPatch(meta: SeatMeta, current: Record<string, unknown> = {}): Record<string, unknown> {
  return { ...current, participation_profile: meta.participation_profile, accountable_person_id: meta.accountable_person_id };
}

// ── audience ─────────────────────────────────────────────────────────────

export interface AudienceEntry {
  ref: string;
  include_linked: boolean;
}

const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";

/**
 * One reference in the form a grant stores and the connector compares:
 * `miadi-chronicle://<n>` for an episode, `miadi-review:<uuid>` for a review,
 * anything else trimmed.
 */
export function normalizeRef(input: string): string {
  const r = input.trim();
  const review = new RegExp(`^(?:miadi-review:(?://)?|review:)(${UUID})$`, "i").exec(r);
  if (review) return `miadi-review:${review[1]!.toLowerCase()}`;
  const episode = /^(?:miadi-chronicle:(?:\/\/)?|ep|episode\s*)?0*(\d{1,5})(\/.*)?$/i.exec(r);
  if (episode) return `miadi-chronicle://${Number(episode[1])}${episode[2] ?? ""}`;
  return r;
}

/** The audience a request names, normalized, or the reason it is refused. */
export function parseAudience(input: unknown): { audience: AudienceEntry[] } | { error: string } {
  if (!Array.isArray(input) || input.length === 0) return { error: "audience must list at least one reference the seat may read" };
  if (input.length > MAX_AUDIENCE) return { error: `audience holds at most ${MAX_AUDIENCE} references` };
  const out: AudienceEntry[] = [];
  for (const raw of input) {
    const entry = typeof raw === "string" ? { ref: raw } : (raw as { ref?: unknown; include_linked?: unknown });
    if (typeof entry?.ref !== "string" || !entry.ref.trim() || entry.ref.length > 300) return { error: "each audience entry is a reference of at most 300 characters" };
    const ref = normalizeRef(entry.ref);
    if (/\s/.test(ref)) return { error: `not a reference: ${entry.ref}` };
    if (!out.some((e) => e.ref === ref)) out.push({ ref, include_linked: entry.include_linked === true });
  }
  return { audience: out };
}

// ── grants ───────────────────────────────────────────────────────────────

export interface Grant {
  id: string;
  credential_id: string;
  seat_id: string;
  client_profile: { id: string; version: number };
  environment: string;
  audience: AudienceEntry[];
  issued_by: string;
  issued_at: string;
  expires_at: string;
  revoked_at?: string;
  revoked_by?: string;
}

/** The same folder as `identityDir()` in lib/identity.ts. */
function grantsFile(): string {
  return join(process.env.MIADI_IDENTITY_DIR?.trim() || "/srv/miadi/identity", "grants.json");
}

export function readGrants(): Grant[] {
  const file = grantsFile();
  if (!existsSync(file)) return [];
  const parsed = JSON.parse(readFileSync(file, "utf8")) as { grants?: Grant[] };
  return Array.isArray(parsed.grants) ? parsed.grants : [];
}

function writeGrants(grants: Grant[]): void {
  const file = grantsFile();
  mkdirSync(dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.${Date.now()}.tmp`;
  writeFileSync(tmp, JSON.stringify({ grants }, null, 2) + "\n", { mode: 0o600 });
  renameSync(tmp, file);
}

export function grantByCredential(credentialId: string): Grant | undefined {
  return readGrants().find((g) => g.credential_id === credentialId);
}

export function grantsOfSeat(seatId: string): Grant[] {
  return readGrants().filter((g) => g.seat_id === seatId);
}

export function grantById(id: string): Grant | undefined {
  return readGrants().find((g) => g.id === id);
}

export function isLive(grant: Grant, now = Date.now()): boolean {
  return !grant.revoked_at && Date.parse(grant.expires_at) > now;
}

export function newGrant(fields: Omit<Grant, "id" | "issued_at">, now = new Date()): Grant {
  return { id: `grant:${randomUUID()}`, issued_at: now.toISOString(), ...fields };
}

/** Insert the grant, or replace the one with its id. */
export function saveGrant(grant: Grant): Grant {
  const all = readGrants().filter((g) => g.id !== grant.id);
  writeGrants([...all, grant]);
  return grant;
}

export function expiryFrom(days: unknown, now = Date.now()): string | { error: string } {
  const d = days === undefined ? DEFAULT_GRANT_DAYS : Number(days);
  if (!Number.isInteger(d) || d < 1 || d > MAX_GRANT_DAYS) return { error: `expires_in_days is a whole number from 1 to ${MAX_GRANT_DAYS}` };
  return new Date(now + d * 24 * 3600 * 1000).toISOString();
}

/** What a seat, its profile and a grant show a reader: never a credential hash. */
export function grantView(grant: Grant, lastUsedAt?: string) {
  const client = clientProfileOf(grant.client_profile.id, grant.client_profile.version);
  return {
    id: grant.id,
    credential_id: grant.credential_id,
    client_profile: { ...grant.client_profile, label: client?.label ?? grant.client_profile.id, provider: client?.provider ?? null },
    environment: grant.environment,
    audience: grant.audience,
    issued_by: grant.issued_by,
    issued_at: grant.issued_at,
    expires_at: grant.expires_at,
    state: grant.revoked_at ? "revoked" : isLive(grant) ? "live" : "expired",
    ...(grant.revoked_at ? { revoked_at: grant.revoked_at, revoked_by: grant.revoked_by } : {}),
    ...(lastUsedAt ? { last_used_at: lastUsedAt } : {}),
  };
}
