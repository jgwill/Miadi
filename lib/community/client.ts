/** Browser-side helpers for the community pages: one fetch wrapper, shared types. */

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

export interface Person { id: string; name: string; role: Role; role_label?: string; email?: string; created_at: string; updated_at?: string }
export interface Me { person: Person; role_label: string; permissions: string[]; credential?: { id: string; label: string }; system?: "writer" | "reader"; circles: { circle_id: string; role: string; since: string; name: string; intention: string }[] }
export interface Token { id: string; label: string; created_at: string; last_used_at?: string; revoked_at?: string }
export interface Circle { id: string; name: string; intention: string; facilitator_id: string; direction?: string; capacity?: number; members: number; member: boolean; created_at: string }
export interface Membership { person_id: string; role: string; since: string; person: Person | null }
export interface Invitation { code: string; circle_id: string; circle_name?: string; invited_by: string; role: string; state?: string; intended_for?: string; max_uses: number; accepted_by: string[]; expires_at?: string }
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

export function can(me: Me | null | undefined, permission: string): boolean {
  if (!me) return false;
  return me.permissions.includes("*") || me.permissions.includes(permission);
}

export function initials(name: string): string {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("") || "?";
}

export function episodeNumberOf(path?: string): string | undefined {
  return path?.match(/-episode-(\d+)-/)?.[1];
}
