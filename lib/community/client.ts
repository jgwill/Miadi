/** Browser-side helpers for the community pages: one fetch wrapper, shared types. */

import type { CeremonyListContext } from "@/lib/ceremony-view";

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
export interface Person { id: string; name: string; role: Role; being?: "human" | "agent"; status: PersonStatus; api_access: boolean; role_label?: string; email?: string; github_handle?: string; local_accounts?: { host: string; user: string }[]; grants?: string[]; role_permissions?: string[]; created_at: string; updated_at?: string; live_tokens?: number; last_seen?: string; circles?: number }
export interface Me { person: Person; role_label: string; permissions: string[]; api_tier?: "write" | "read" | null; credential?: { id: string; label: string }; system?: "writer" | "reader"; circles: { circle_id: string; role: string; since: string; name: string; intention: string }[]; seat?: SeatSelf; accountable_for?: SeatView[]; accountable_for_unavailable?: true }
/** One grant of a Research Participant seat, as the seat routes show it (jgwill/Miadi#976). */
export interface GrantView { id: string; credential_id: string; client_profile: { id: string; version: number; label: string; provider: string | null }; environment: string; audience: { ref: string; include_linked: boolean }[]; issued_by: string; issued_at: string; expires_at: string; state: "live" | "revoked" | "expired"; revoked_at?: string; last_used_at?: string }
/** A Research Participant seat with its grants: who it is, what it holds, who answers for it. */
export interface SeatView { seat: { id: string; name: string; status: string }; profile: { id: string; version: number; label?: string }; accountable_person?: { id: string; name: string | null }; grants: GrantView[] }
/** What a seat's own who-am-I says of it. */
export interface SeatSelf { profile: { id: string; version: number; label: string }; client_profile: { id: string; label: string; provider: string }; grant: { id: string; environment: string; audience: { ref: string; include_linked: boolean }[]; expires_at: string }; accountable_person: { id: string; name: string } }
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
}
/** What GET /api/identity/people/[id] answers the admin. */
export interface PersonDetail { person: Person; tokens: Token[]; circles: { circle_id: string; name: string; role: string; since: string }[] }
export interface Invitation { code: string; circle_id: string; circle_ids?: string[]; circle_name?: string; invited_by: string; role: string; state?: string; intended_for?: string; intended_email?: string; max_uses: number; accepted_by: string[]; expires_at?: string }
/** What POST /api/circles/[id]/invite answers: the code, the link a QR carries, and the mail result when it was sent. */
export interface Minted { invitation: Invitation; link: string; delivery: { sent: true; to: string; id: string } | { sent: false; to: string; reason: string } | null }
/** What GET /api/identity/invitations/[code] shows a code holder before registering. `known_address`: the address it was sent to already belongs to a person, so they sign in instead. */
export interface PublicInvitation { code: string; role: string; state: "open" | "revoked" | "expired" | "exhausted"; circle_name: string; circle_names?: string[]; invited_by_name?: string; intended_for?: string; expires_at?: string; has_email: boolean; known_address?: boolean; activates?: boolean }
export interface Ceremony { id: string; type: string; direction: string; intentions: string[]; participants: string[]; medicines_used: string[]; timestamp: string; episode_path?: string; episode_number?: number; circle_id?: string; closes?: string }

export type ApiResult<T> = { ok: boolean; status: number; data: T & { error?: string; hint?: string } };

export async function api<T>(path: string, init?: RequestInit & { json?: unknown }): Promise<ApiResult<T>> {
  const { json, ...rest } = init ?? {};
  const res = await fetch(path, {
    credentials: "include",
    ...rest,
    headers: { ...(json !== undefined ? { "Content-Type": "application/json" } : {}), ...(rest.headers ?? {}) },
    ...(json !== undefined ? { body: JSON.stringify(json) } : {}),
  });
  let data: unknown = {};
  try {
    data = await res.json();
  } catch {
    /* empty body */
  }
  return { ok: res.ok, status: res.status, data: data as T & { error?: string; hint?: string } };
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
export interface CommunityConfig { registration: RegistrationMode; default_role: Role; default_api_access: boolean; role_grants: Partial<Record<Role, string[]>>; site_notice?: string; updated_at?: string; updated_by?: string }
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
