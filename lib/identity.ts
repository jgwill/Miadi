/**
 * Who is calling.
 *
 * Until 2026-09-18 Miadi could not tell two people apart: `lib/api-gate.ts`
 * knows two shared tokens (writer, reader) and loopback. This file adds a
 * person behind a token, on top of the gate and without weakening it:
 *
 * - a person is a `human` node on the chronicle wheel with a role
 *   (`@medicine-wheel/community-identity`, `personFromNode`);
 * - the secret that proves it is a credential kept on this host, hashed,
 *   under `MIADI_IDENTITY_DIR` (default `/srv/miadi/identity`, which the
 *   daily backup covers), never on the wheel;
 * - the two legacy tokens keep working and resolve to system identities,
 *   so nothing that authenticated yesterday stops today.
 *
 * jgwill/Miadi#647 (episode 349), on Guillaume's word: "users get the right
 * to create their own token", "I want it to work".
 */

import { NextResponse } from "next/server";
import { join } from "node:path";
import {
  JsonConfigStore,
  JsonlAuditStore,
  JsonlCredentialStore,
  JsonlInvitationStore,
  permissionsFor,
  personFromNode,
  type AuditAction,
  type AuditEntityType,
  type CommunityConfig,
  type CredentialRecord,
  type Permission,
  type Person,
} from "@medicine-wheel/community-identity";
import { MedicineWheelClientError } from "@medicine-wheel/client";
import { requireMiadiAuth } from "@/lib/api-gate";
import { bearerToken, isWriterToken, readerToken } from "@/lib/api-tokens";
import { wheel } from "@/lib/wheel";
import { SKILL_NAMED_PERMISSIONS, SKILLS_ADMIN } from "@miadi/llmops/skills/permissions";
import { isNamedPermission, miadiRolePermissions, personGrantsOf } from "@/lib/community/permissions";

export const IDENTITY_COOKIE = "miadi_identity";

export function identityDir(): string {
  return process.env.MIADI_IDENTITY_DIR?.trim() || "/srv/miadi/identity";
}

let credentialStore: JsonlCredentialStore | null = null;
let invitationStore: JsonlInvitationStore | null = null;
let auditStore: JsonlAuditStore | null = null;
let configStore: JsonConfigStore | null = null;

export function credentials(): JsonlCredentialStore {
  if (!credentialStore) credentialStore = new JsonlCredentialStore(join(identityDir(), "credentials.jsonl"));
  return credentialStore;
}

export function invitations(): JsonlInvitationStore {
  if (!invitationStore) invitationStore = new JsonlInvitationStore(join(identityDir(), "invitations.jsonl"));
  return invitationStore;
}

/** Who did what to whom: the admin's Audit tab reads it; every mutating route writes it. */
export function auditLog(): JsonlAuditStore {
  if (!auditStore) auditStore = new JsonlAuditStore(join(identityDir(), "audit.jsonl"));
  return auditStore;
}

/** The community's configuration: registration mode, default role, role grants, site notice. */
export function communityConfig(): JsonConfigStore {
  if (!configStore) configStore = new JsonConfigStore(join(identityDir(), "config.json"));
  return configStore;
}

/** Record an action. Never throws: an audit failure must not turn a done action into a reported failure. */
export async function audit(
  actor: Pick<Person, "id" | "name"> | Identity,
  action: AuditAction,
  entity?: { type: AuditEntityType; id: string },
  metadata?: Record<string, unknown>,
  request?: Request,
): Promise<void> {
  const person = "person" in actor ? actor.person : actor;
  try {
    await auditLog().log({
      actor_id: person.id,
      actor_name: person.name,
      action,
      ...(entity ? { entity_type: entity.type, entity_id: entity.id } : {}),
      ...(metadata ? { metadata } : {}),
      ...(request ? { origin: request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "loopback" } : {}),
    });
  } catch (err) {
    console.error("[audit] could not record", action, err);
  }
}

export interface Identity {
  person: Person;
  /** The credential that proved it; absent for the two legacy tokens. */
  credential?: Pick<CredentialRecord, "id" | "label">;
  /** Set when the caller used one of the legacy shared tokens. */
  system?: "writer" | "reader";
  /** Permissions given to this person alone, on top of their role (`lib/community/permissions.ts`). */
  grants?: string[];
}

function systemIdentity(kind: "writer" | "reader"): Identity {
  const now = "2026-09-18T00:00:00.000Z";
  return {
    system: kind,
    person: {
      id: `system:${kind}`,
      name: kind === "writer" ? "Miadi (writer token)" : "Miadi (reader token)",
      role: kind === "writer" ? "admin" : "participant",
      // A legacy token is held by software, never by a person (jgwill/medicine-wheel#152).
      being: "agent",
      status: "active",
      api_access: false,
      created_at: now,
      updated_at: now,
    },
  };
}

export function cookieToken(request: Request): string | null {
  const raw = request.headers.get("cookie");
  if (!raw) return null;
  for (const part of raw.split(";")) {
    const [k, ...rest] = part.trim().split("=");
    if (k === IDENTITY_COOKIE) {
      const v = rest.join("=").trim();
      return v ? decodeURIComponent(v) : null;
    }
  }
  return null;
}

/** The token a request presents: Authorization bearer, `x-miadi-token`, or the identity cookie. */
export function presentedIdentityToken(request: Request): string | null {
  return bearerToken(request) ?? request.headers.get("x-miadi-token")?.trim() ?? cookieToken(request);
}

/** Resolve the caller. Null when no token, an unknown or revoked token, or a token whose person left the wheel. */
export async function identityOf(request: Request): Promise<Identity | null> {
  const token = presentedIdentityToken(request);
  if (!token) return null;
  return identityFromToken(token);
}

/** Resolve one token: a legacy shared token to its system identity, a person's token to the person. */
export async function identityFromToken(token: string): Promise<Identity | null> {
  if (isWriterToken(token)) return systemIdentity("writer");
  const privateReader = readerToken();
  if (privateReader && token === privateReader) return systemIdentity("reader");
  const record = await credentials().verify(token);
  if (!record) return null;
  let node: Awaited<ReturnType<ReturnType<typeof wheel>["nodes"]["get"]>>;
  try {
    node = await wheel().nodes.get(record.person_id);
  } catch (err) {
    const known = lastKnown.get(record.id);
    if (known && err instanceof MedicineWheelClientError && err.status >= 500) {
      console.warn(`[identity] wheel unreachable, keeping ${known.person.name} signed in from the last answer: ${err.message}`);
      return known;
    }
    throw err;
  }
  const person = personFromNode(node);
  // A deactivated person keeps their node and history; their tokens open nothing.
  if (!person || person.status === "deactivated") {
    lastKnown.delete(record.id);
    return null;
  }
  const identity: Identity = { person, credential: { id: record.id, label: record.label }, grants: personGrantsOf(node?.metadata) };
  lastKnown.set(record.id, identity);
  return identity;
}

/** A person by their node, with no credential: for an act they decided earlier (jgwill/Miadi#1390). Null once deactivated. */
export async function identityOfPerson(id: string): Promise<Identity | null> {
  const node = await wheel().nodes.get(id);
  const person = personFromNode(node);
  if (!person || person.status === "deactivated") return null;
  return { person, grants: personGrantsOf(node?.metadata) };
}

/**
 * The person each credential last resolved to, by credential id. The token is
 * verified locally, but the person lives on the chronicle wheel behind an ssh
 * tunnel; when the tunnel dropped, every signed-in person read as signed out
 * (the nav said "Not signed in", the cockpit said "locked") and Guillaume
 * signed in again three times in two days (2026-09-21). A credential this
 * process already resolved keeps its person through a wheel outage. A revoked
 * token fails `verify` above, and a deactivation lands on the next answer.
 */
const lastKnown = new Map<string, Identity>();

/**
 * Who holds the permissions held by name before anyone is given them: Guillaume, alone
 * (ruled on jgwill/Miadi#1206, 2026-12-22). A factory of another person names its own.
 */
const FIRST_HOLDER = "node:human:1789710464906:v02y5m";

/** The permissions a person holds as their first holder: publishing shared skills and saying who else may. */
export function firstHolderPermissions(personId: string): readonly string[] {
  return personId === (process.env.MIADI_SKILLS_FIRST_HOLDER?.trim() || FIRST_HOLDER) ? SKILL_NAMED_PERMISSIONS : [];
}

/**
 * May this identity do this? Its role with the community's grants applied, or
 * a permission given to this person alone. `permission` is a community-identity
 * permission or a Miadi one from `PERMISSION_CATALOG`; a Miadi permission is
 * reached by the admin's `*`, a personal grant, or `MIADI_ROLE_PERMISSIONS`.
 * One held by name is reached by its first holder and a personal grant only.
 */
export async function may(identity: Identity, permission: Permission | string): Promise<boolean> {
  if (isNamedPermission(permission)) return !identity.system && (firstHolderPermissions(identity.person.id).includes(permission) || (identity.grants ?? []).includes(permission));
  if (identity.grants?.includes(permission)) return true;
  if (miadiRolePermissions(identity.person.role).includes(permission)) return true;
  const config: CommunityConfig = await communityConfig().get();
  return permissionsFor(identity.person.role, config).some((p) => p === "*" || p === permission);
}

/**
 * Why this identity is not handed a token of that person, or null. A token acts as its person, so
 * one of someone who holds a permission by name is theirs to generate, or a holder of
 * `skills_admin`'s: an admin's `*` or the writer token would reach through it what it does not carry.
 */
export async function tokenRefusal(identity: Identity, personId: string, grants: readonly string[]): Promise<string | null> {
  const named = [...new Set([...firstHolderPermissions(personId), ...grants.filter(isNamedPermission)])];
  if (named.length === 0 || (!identity.system && identity.person.id === personId) || (await may(identity, SKILLS_ADMIN))) return null;
  return `They hold ${named.join(" and ")} by name: a token that acts as them is generated by themselves, or by a holder of ${SKILLS_ADMIN}`;
}

/** Everything this identity may do: its role's permissions with the community's grants, the Miadi ones its role holds, then its own. `*` does not stand for those held by name, so they are listed. */
export async function effectivePermissions(identity: Identity): Promise<string[]> {
  const fromRole = permissionsFor(identity.person.role, await communityConfig().get());
  return [...new Set([...fromRole, ...miadiRolePermissions(identity.person.role), ...(identity.system ? [] : firstHolderPermissions(identity.person.id)), ...(identity.grants ?? [])])];
}

export type Required = { identity: Identity; response?: undefined } | { identity?: undefined; response: NextResponse };

/**
 * The one check an identity-bearing route needs. 401 without a person, 403
 * without the permission. The legacy writer token is an admin; the legacy
 * reader token is a participant.
 */
export async function requireIdentity(request: Request, options: { permission?: Permission | string; nobodyIsAnAnswer?: boolean } = {}): Promise<Required> {
  let identity: Identity | null;
  try {
    identity = await identityOf(request);
  } catch (err) {
    if (err instanceof MedicineWheelClientError) {
      return { response: NextResponse.json({ error: err.message, store: "chronicle-wheel" }, { status: err.status }) };
    }
    throw err;
  }
  if (!identity) {
    // A page asking who is looking: a visitor is an answer, and a 401 would be a red line in their console.
    if (options.nobodyIsAnAnswer) return { response: NextResponse.json({ person: null }, { headers: { "cache-control": "no-store" } }) };
    return {
      response: NextResponse.json(
        { error: "Sign in first", hint: "POST /api/identity/login with your token, or send Authorization: Bearer <token>" },
        { status: 401, headers: { "cache-control": "no-store" } },
      ),
    };
  }
  if (options.permission && !(await may(identity, options.permission))) {
    return {
      response: NextResponse.json(
        { error: `Your role (${identity.person.role}) does not carry ${options.permission}` },
        { status: 403, headers: { "cache-control": "no-store" } },
      ),
    };
  }
  return { identity };
}

/**
 * The read gate for what a circle holds. `requireMiadiAuth` admits loopback,
 * the tailnet and the two shared tokens, and never reads the identity cookie,
 * so a person signed in on the public front was refused the ceremonies that
 * `/api/identity/me` had just recognised them for (measured 2026-09-18 through
 * ngrok on ep349's room: me 200, ceremony list 401). A signed-in person may read.
 */
export async function requireReader(request: Request): Promise<Response | null> {
  const denied = requireMiadiAuth(request);
  if (!denied) return null;
  const who = await identityOf(request).catch(() => null);
  return who ? null : denied;
}

function isHttps(request: Request): boolean {
  const proto = request.headers.get("x-forwarded-proto");
  if (proto) return proto.split(",")[0]!.trim() === "https";
  return new URL(request.url).protocol === "https:";
}

/**
 * 400 days, the longest a browser keeps a cookie. `/api/identity/me` sets it
 * again on every answer, so a browser in use stays signed in: it is signed
 * out by signing out or revoking the token, not by the calendar.
 */
const IDENTITY_COOKIE_MAX_AGE = 60 * 60 * 24 * 400;

export function withIdentityCookie<T extends NextResponse>(response: T, request: Request, token: string): T {
  response.cookies.set(IDENTITY_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: isHttps(request),
    path: "/",
    maxAge: IDENTITY_COOKIE_MAX_AGE,
  });
  return response;
}

export function withoutIdentityCookie<T extends NextResponse>(response: T): T {
  response.cookies.set(IDENTITY_COOKIE, "", { httpOnly: true, sameSite: "lax", path: "/", maxAge: 0 });
  return response;
}

/**
 * Every node that can hold a seat: a person (`human`) or an agent (`agent`,
 * @medicine-wheel 0.17.0, jgwill/medicine-wheel#152). Only people are human on
 * the wheel; an agent holding a seat is recorded as what it is.
 */
export async function seatHolderNodes() {
  const [humans, agents] = await Promise.all([
    wheel().nodes.list({ type: "human", limit: "all" }),
    wheel().nodes.list({ type: "agent", limit: "all" }),
  ]);
  return [...humans.items, ...agents.items];
}

/**
 * The person who holds this address, compared without case, or null. One
 * address is one person: an invitation mailed to someone already on the wheel
 * created a second Ava until this was checked (jgwill/Miadi#705).
 */
export async function personByEmail(address: string, exceptId?: string): Promise<Person | null> {
  const wanted = address.trim().toLowerCase();
  if (!wanted) return null;
  const nodes = await seatHolderNodes();
  for (const node of nodes) {
    const person = personFromNode(node);
    if (person && person.id !== exceptId && person.email?.trim().toLowerCase() === wanted) return person;
  }
  return null;
}

/**
 * The person who holds this GitHub handle, compared without case (GitHub
 * logins are), or null. One handle is one person, as one address is
 * (jgwill/Miadi#874).
 */
export async function personByGithubHandle(handle: string, exceptId?: string): Promise<Person | null> {
  const wanted = handle.trim().replace(/^@/, "").toLowerCase();
  if (!wanted) return null;
  const nodes = await seatHolderNodes();
  for (const node of nodes) {
    const person = personFromNode(node);
    if (person && person.id !== exceptId && person.github_handle?.toLowerCase() === wanted) return person;
  }
  return null;
}

/** Map a wheel error into a response; rethrow anything else. */
export function wheelFailure(err: unknown, where: string): NextResponse {
  if (err instanceof MedicineWheelClientError) {
    console.error(`[${where}] ${err.message}`);
    return NextResponse.json({ error: err.message, store: "chronicle-wheel" }, { status: err.status });
  }
  // The client's wait also covers the body: a long answer cut in the middle arrives here as the
  // runtime's own TimeoutError, not as the client's error (jgwill/Miadi#1254).
  if (err instanceof Error && (err.name === "TimeoutError" || err.name === "AbortError")) {
    console.error(`[${where}] the wheel did not finish its answer: ${err.message}`);
    return NextResponse.json({ error: "The wheel did not finish its answer in time", store: "chronicle-wheel" }, { status: 504 });
  }
  console.error(`[${where}] error:`, err);
  return NextResponse.json({ error: `Failed: ${where}` }, { status: 500 });
}
