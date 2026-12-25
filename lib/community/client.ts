/** Browser-side helpers for the community pages: one fetch wrapper, shared types. */

import type { CeremonyListContext } from "@/lib/ceremony-view";
import type { AgentKind } from "@/lib/session-reach";

export function agentKindLabel(kind: AgentKind): string {
  return kind.name === "server" ? `server agent on ${kind.hosts.join(", ")}` : "client agent";
}

export type Role =
  | "participant"
  | "emerging_guide"
  | "ceremony_facilitator"
  | "firekeeper"
  | "story_keeper"
  | "admin"
  | "companion_ai"
  | "integration_ai";

export const ROLES: Role[] = ["participant", "emerging_guide", "ceremony_facilitator", "firekeeper", "story_keeper", "admin", "companion_ai", "integration_ai"];

export const ROLE_LABELS: Record<Role, string> = {
  participant: "Participant",
  emerging_guide: "Emerging Guide",
  ceremony_facilitator: "Ceremony Facilitator",
  firekeeper: "Firekeeper",
  story_keeper: "Story Keeper",
  admin: "Admin",
  companion_ai: "Companion AI",
  integration_ai: "Integration AI",
};

export type PersonStatus = "active" | "deactivated";
/** `being`: what holds the seat, a person (`human`) or an agent (`agent`), jgwill/medicine-wheel#152. */
export interface Person { id: string; name: string; role: Role; being?: "human" | "agent"; status: PersonStatus; api_access: boolean; role_label?: string; email?: string; github_handle?: string; output_language?: string; local_accounts?: { host: string; user: string }[]; grants?: string[]; role_permissions?: string[]; created_at: string; updated_at?: string; live_tokens?: number; last_seen?: string; circles?: number }
export interface Me { person: Person; kind?: AgentKind; role_label: string; permissions: string[]; api_tier?: "write" | "read" | null; credential?: { id: string; label: string }; system?: "writer" | "reader"; circles: { circle_id: string; role: string; since: string; name: string; intention: string; /** The person's own circle. */ own?: boolean }[]; /** The wheel could not be reached for circles. */ circles_unavailable?: boolean; /** For an agent: whom it comes from, who answers for it, whom it serves. */ relations?: AgentRelations }
/**
 * A person and their agents (lib/agent-kinship.ts, Episode 580 phase 2). A relation is read back with the words of
 * the one who said it. `sees_circles`: what an agent sees of the circles of the person it serves.
 */
export type SeesCircles = "none" | "facilitated" | "sits_in";
/** What an agent inherits of the sessions of the person it serves (jgwill/Miadi#1203): it starts sessions where the person may, and reaches the sessions the person reaches at most at `reach`. */
export interface SessionChoice { start: boolean; reach: "none" | "session_witness" | "session_full" }
export interface Said { words?: string; said_by?: string; said_by_name?: string; since: string }
export interface SaidOfPerson extends Said { person_id: string; person_name: string }
export interface AgentRelations { comes_from: SaidOfPerson[]; responsibility_held_by: SaidOfPerson[]; serves: (SaidOfPerson & { sees_circles: SeesCircles; sessions?: SessionChoice })[]; sees_circles: { circle_id: string; circle_name: string; through_person_id: string; through_person_name: string; scope: string }[] }
/** One agent of the signed-in person, as GET /api/identity/agents lists it. */
export interface PersonAgent { id: string; name: string; status: PersonStatus; kind?: AgentKind; gave_rise_to?: Said; answers_for?: Said; served_by?: Said & { sees_circles: SeesCircles; sessions?: SessionChoice }; /** `tokens`: list and revoke. `generate`: also generate one (without manage_people, only for a Participant with no permission of its own). */ can: { relate: boolean; tokens: boolean; generate: boolean }; /** Why an admin generates its token: its role, or a permission of its own. */ token_by_admin?: { reason: "role"; role_label: string } | { reason: "grant" }; live_tokens?: number }
/** What GET /api/identity/agents/[id] answers. */
export interface AgentDetail { agent: { id: string; name: string; being: "human" | "agent"; role: string; role_label?: string; status: PersonStatus }; relations: AgentRelations; standing: { gave_rise_to: boolean; answers_for: boolean; served_by: boolean }; can: { relate: boolean; tokens: boolean } }
/** What GET /api/circles/[id]/agent-readers answers a member: the circle's answer and the agents within reach of it. */
export interface CircleAgentReadersView {
  circle: { id: string; name: string; facilitator_id: string; facilitator_name: string; facilitator_active: boolean };
  answer: { answer: "allowed" | "refused"; set_by: string; set_by_name: string; set_at: string } | null;
  when_unset: "allowed" | "refused" | "facilitator";
  /** `through_person_active`: an agent reads through a member only while that member is active. */
  readers: { agent_id: string; agent_name: string; through_person_id: string; through_person_name: string; through_person_active: boolean; scope: string; sees: boolean; sits_in_circle: boolean }[];
  can: { refuse: boolean; allow: boolean };
}
export interface Token { id: string; label: string; created_at: string; last_used_at?: string; revoked_at?: string }
export type CircleType = "ongoing" | "seasonal" | "one_time";
export interface CircleContainer { private_by_default: boolean; explicit_sharing_consent: boolean; hide_engagement_metrics: boolean }
export interface Circle { id: string; name: string; intention: string; facilitator_id: string; facilitator_name?: string; direction?: string; capacity?: number; circle_type: CircleType; is_public: boolean; active: boolean; container: CircleContainer; episode_path?: string; members: number; member: boolean; created_at: string; updated_at?: string }
export interface Membership { person_id: string; role: string; since: string; person: Person | null }
export const CIRCLE_TYPES: { value: CircleType; label: string }[] = [{ value: "ongoing", label: "Ongoing" }, { value: "seasonal", label: "Seasonal" }, { value: "one_time", label: "One time" }];
/** What GET /api/circles/[id] answers: the circle, who sits in it, what the caller may do there. */
export interface CircleView {
  circle: Omit<Circle, "members" | "member"> & { facilitator_name?: string };
  members: Membership[];
  me: { role: string } | null;
  can: { invite: boolean; open_ceremony: boolean; manage: boolean; delete: boolean; leave: boolean };
  invitations: Invitation[] | { open: number };
  ceremonies: Ceremony[];
  /** Episode titles and circle names for the ceremony cards. */
  context?: CeremonyListContext;
  /** The episode the circle serves, read from its folder (jgwill/Miadi#1061). */
  episode?: { title: string; goal: string; status: string; number_label: string; date: string } | null;
}
/** What GET /api/identity/people/[id] answers the admin. */
export interface PersonDetail { person: Person; kind?: AgentKind; tokens: Token[]; circles: { circle_id: string; name: string; role: string; since: string }[]; /** The agents this person answers for. */ answers_for_agents?: { id: string; name: string }[] }
export interface Invitation { code: string; circle_id: string; circle_ids?: string[]; circle_name?: string; invited_by: string; role: string; state?: string; intended_for?: string; intended_email?: string; max_uses: number; accepted_by: string[]; expires_at?: string }
/** What POST /api/circles/[id]/invite answers: the code, the link a QR carries, and the mail result when it was sent. */
export interface Minted { invitation: Invitation; link: string; delivery: { sent: true; to: string; id: string } | { sent: false; to: string; reason: string } | null }
/** What GET /api/identity/invitations/[code] shows a code holder before registering. `known_address`: the address it was sent to already belongs to a person, so they sign in instead. */
export interface PublicInvitation { code: string; role: string; state: "open" | "revoked" | "expired" | "exhausted"; circle_name: string; circle_names?: string[]; invited_by_name?: string; intended_for?: string; expires_at?: string; has_email: boolean; known_address?: boolean; activates?: boolean }
export interface Ceremony { id: string; type: string; direction: string; intentions: string[]; participants: string[]; medicines_used: string[]; timestamp: string; episode_path?: string; episode_number?: number; circle_id?: string; closes?: string }

export type ApiResult<T> = { ok: boolean; status: number; data: T & { error?: string; hint?: string } };

/**
 * One request to Miadi. An act (any method but GET) that the network drops answers as a failure with its words: every
 * caller waits for it with its button off, and a rejection left "Speaking…" on the page until a reload, which lost what
 * the person had written (jgwill/Miadi#1197). A read that is dropped still rejects.
 */
export async function api<T>(path: string, init?: RequestInit & { json?: unknown }): Promise<ApiResult<T>> {
  const { json, ...rest } = init ?? {};
  const act = !!rest.method && rest.method.toUpperCase() !== "GET";
  const res = await fetch(path, {
    credentials: "include",
    ...rest,
    headers: { ...(json !== undefined ? { "Content-Type": "application/json" } : {}), ...(rest.headers ?? {}) },
    ...(json !== undefined ? { body: JSON.stringify(json) } : {}),
  }).catch((err: unknown) => {
    if (act && !rest.signal?.aborted) return null;
    throw err;
  });
  if (!res) return { ok: false, status: 0, data: { error: "Miadi did not answer. Look at your connection, then try again." } as T & { error?: string } };
  let data: unknown = {};
  try {
    data = await res.json();
  } catch {
    /* empty body */
  }
  return { ok: res.ok, status: res.status, data: data as T & { error?: string; hint?: string } };
}

const AGAIN_MS = [1_000, 3_000, 8_000];

/**
 * A read asked again when nobody answered: the network dropped it, or the wheel, which is on another host, was slow
 * (a status of 500 or more). A page opened at such a moment stayed on its error, or on "loading", until the person
 * reloaded it (jgwill/Miadi#1197). Only for a read: an act asked twice could be done twice.
 * `onWait` is called before each wait, so the page can say that it asks again.
 */
export async function readAgain<T>(read: () => Promise<ApiResult<T>>, waits: readonly number[] = AGAIN_MS, onWait?: () => void): Promise<ApiResult<T>> {
  for (let i = 0; ; i += 1) {
    const answer = await read().catch(() => ({ ok: false, status: 0, data: { error: "Miadi did not answer. Look at your connection, then open the page again." } as T & { error?: string } }));
    if (answer.ok || (answer.status > 0 && answer.status < 500) || i >= waits.length) return answer;
    onWait?.();
    await new Promise((done) => setTimeout(done, waits[i]));
  }
}

/**
 * Who is looking, for a page in the browser. A visitor is answered with a 200, so nothing is logged
 * as a failure on every page, and is returned here as the 401 every caller already reads.
 */
export async function whoAmI(): Promise<ApiResult<Me>> {
  const answer = await api<Me | { person: null }>("/api/identity/me?anonymous=ok", { cache: "no-store" });
  if (answer.ok && !answer.data.person) return { ok: false, status: 401, data: { error: "Sign in first" } as ApiResult<Me>["data"] };
  return answer as ApiResult<Me>;
}

export function can(me: Me | null | undefined, permission: string): boolean {
  if (!me) return false;
  return me.permissions.includes("*") || me.permissions.includes(permission);
}

export function initials(name: string): string {
  return name.split(/\s+/).filter((w) => /^[\p{L}\p{N}]/u.test(w)).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("") || "?";
}

export function episodeNumberOf(path?: string): string | undefined {
  return path?.match(/-episode-(\d+)-/)?.[1];
}

export interface AuditRecord { id: string; at: string; actor_id: string; actor_name?: string; action: string; entity_type?: string; entity_id?: string; metadata?: Record<string, unknown>; origin?: string }
export type RegistrationMode = "invite_only" | "open" | "closed";
export interface CommunityConfig { registration: RegistrationMode; default_role: Role; default_api_access: boolean; role_grants: Partial<Record<Role, string[]>>; site_notice?: string; output_languages: string[]; default_output_language: string; updated_at?: string; updated_by?: string }
export interface Stats {
  people: { total: number; new_this_week: number; deactivated: number; by_role: Record<string, { total: number; active: number }> };
  circles: { total: number; active: number };
  ceremonies: { total: number; completed: number; last_30_days: number };
  turns: { total: number; last_30_days: number };
  last_7_days: { new_people: number; turns_spoken: number; ceremonies_opened: number; ceremonies_closed: number; diary_entries: number; sign_ins: number; invitations_accepted: number };
  generated_at: string;
}
export interface Analytics {
  range: string; since: string;
  daily: { date: string; turns: number; ceremonies_opened: number; ceremonies_closed: number; diary: number; new_people: number; sign_ins: number }[];
  ceremonies_by_direction: Record<string, number>;
  ceremonies_by_type: Record<string, number>;
  people_by_role: Record<string, number>;
  top_circles: { id: string; name: string; ceremonies: number }[];
  totals: { turns: number; ceremonies: number; diary: number; sign_ins: number; new_people: number; witnessings: number };
}

export const ROLE_GLYPH: Record<Role, string> = { participant: "🌱", emerging_guide: "🌿", ceremony_facilitator: "🔥", firekeeper: "🛡️", story_keeper: "📖", admin: "🏛️", companion_ai: "🤖", integration_ai: "🔌" };

export function relTime(iso?: string): string {
  if (!iso) return "never";
  const d = Date.now() - Date.parse(iso);
  const m = Math.round(d / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 48) return `${h} h ago`;
  return `${Math.round(h / 24)} d ago`;
}
