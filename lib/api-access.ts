/**
 * What a request may do with the API: write, read, or nothing.
 *
 * WHY THIS EXISTS. The API gates were written for two shared tokens
 * (`lib/api-tokens.ts`) and checked them synchronously, route by route. On
 * 2026-09-18 people got their own tokens (`lib/identity.ts`, #647), and those
 * opened `/api/identity/*` and nothing else: on 2026-09-19 Guillaume, an admin,
 * ran `tushell scan '*'` through the tailnet front and got 401 from
 * `/api/scan` with a token `/api/identity/me` recognised as his.
 *
 * A PERSON'S TIER COMES FROM THEIR ROLE, with the community's grants applied
 * (`/srv/miadi/identity/config.json`, edited in /admin → Config):
 *
 *   write — a role carrying every permission (`*`: the admin). The same reach
 *           as MIADI_API_TOKEN_WRITER.
 *   read  — a role carrying `read_public_api`. The same reach as
 *           MIADI_API_TOKEN_READER. By default only `integration_ai` carries
 *           it; an admin grants it to any other role from /admin → Config
 *           ("Reads the API"), and the grant takes effect on the next request.
 *
 * Every other role has no API tier; `/api/identity/*` and the circle routes
 * still recognise them through `requireIdentity` / `requireReader`.
 *
 * THE LEGACY TOKENS ARE UNCHANGED AND ARE CHECKED FIRST, synchronously, by the
 * same functions as before. A person is looked up (credential file, then the
 * wheel for the role) only when no legacy token matched, so nothing that worked
 * yesterday pays for this.
 *
 * WHICH CARRIER, WHICH TIER. A person's token is read from
 * `Authorization: Bearer`, `x-miadi-token`, or the `miadi_identity` cookie
 * that signing in at /me sets. The cookie is SameSite=lax, so a browser sends
 * it cross-site only on a top-level GET: through the cookie a GET or HEAD is
 * held to read, and a write needs a non-GET method, which a foreign page
 * cannot send with the cookie. `?token=` is not read for people: a person's
 * token in a URL ends up in history and logs.
 */

import { NextResponse } from "next/server";
import { mayDo, permissionsFor, ROLES, type CommunityConfig } from "@medicine-wheel/community-identity";
import { requireMiadiAuth } from "@/lib/api-gate";
import { bearerToken, isReaderToken, isWriterToken } from "@/lib/api-tokens";
import { communityConfig, cookieToken, identityFromToken, type Identity } from "@/lib/identity";
import { connectorAttested } from "@/lib/connector-attestation";

export type ApiTier = "write" | "read";

export interface PersonAccess {
  identity: Identity;
  /** Null when the person's role carries no API tier. */
  tier: ApiTier | null;
}

type Role = Identity["person"]["role"];

/** The tier a role carries under these grants; `{}` gives the map's own answer. */
export function tierUnder(role: Role, grants: Pick<CommunityConfig, "role_grants">): ApiTier | null {
  if (permissionsFor(role, grants).includes("*")) return "write";
  if (mayDo(role, "read_public_api", grants)) return "read";
  return null;
}

/** The tier a role carries, with the community's grants applied. */
export async function tierOfRole(role: Role): Promise<ApiTier | null> {
  return tierUnder(role, await communityConfig().get());
}

/**
 * The tier one person carries: their role's, or read when `read_public_api`
 * was given to them alone (`lib/community/permissions.ts`). Write is never a
 * personal grant: it stays with the role that carries `*`.
 */
export async function tierOfIdentity(identity: Identity): Promise<ApiTier | null> {
  // A Research Participant seat has no tier of its own (jgwill/Miadi#976): see seatTier.
  if (identity.participation) return null;
  const fromRole = await tierOfRole(identity.person.role);
  if (fromRole) return fromRole;
  return identity.grants?.includes("read_public_api") ? "read" : null;
}

/** Every role's tier, by the map alone and with the community's grants: for the admin's Config tab. */
export async function apiTiers(): Promise<{ by_map: Record<Role, ApiTier | null>; effective: Record<Role, ApiTier | null> }> {
  const config = await communityConfig().get();
  const by_map = Object.fromEntries(ROLES.map((r) => [r, tierUnder(r, { role_grants: {} })])) as Record<Role, ApiTier | null>;
  const effective = Object.fromEntries(ROLES.map((r) => [r, tierUnder(r, config)])) as Record<Role, ApiTier | null>;
  return { by_map, effective };
}

function isSafeMethod(method: string): boolean {
  const m = method.toUpperCase();
  return m === "GET" || m === "HEAD";
}

/**
 * A seat reads through the connector and nothing else: the read tier on a
 * GET or HEAD the connector vouches for, and no tier anywhere else. Write is
 * never a seat's (participant-seat.spec.md, "The ceiling").
 */
export function seatTier(request: Request, method: string = request.method): ApiTier | null {
  return connectorAttested(request) && isSafeMethod(method) ? "read" : null;
}

async function personFrom(token: string | null | undefined): Promise<Identity | null> {
  if (!token) return null;
  // A legacy token is not a person; the legacy checks already answered for it.
  if (isWriterToken(token) || isReaderToken(token)) return null;
  const identity = await identityFromToken(token).catch((err) => {
    console.error("[api-access] could not resolve a person token:", err instanceof Error ? err.message : err);
    return null;
  });
  return identity && !identity.system ? identity : null;
}

/**
 * The person behind this request and their API tier, or null when the request
 * carries no person's token. Header carriers first, then the cookie.
 * `method` overrides the request's own, for a capability answer given on a
 * GET about the POST it describes.
 */
export async function personAccess(request: Request, method: string = request.method): Promise<PersonAccess | null> {
  const header = bearerToken(request) ?? request.headers.get("x-miadi-token")?.trim() ?? null;
  const fromHeader = await personFrom(header);
  if (fromHeader) return { identity: fromHeader, tier: fromHeader.participation ? seatTier(request, method) : await tierOfIdentity(fromHeader) };
  const fromCookie = await personFrom(cookieToken(request));
  if (!fromCookie) return null;
  if (fromCookie.participation) return { identity: fromCookie, tier: null };
  const tier = await tierOfIdentity(fromCookie);
  return { identity: fromCookie, tier: tier === "write" && isSafeMethod(method) ? "read" : tier };
}

function allows(tier: ApiTier | null, write: boolean): boolean {
  return tier === "write" || (tier === "read" && !write);
}

/**
 * Async `requireMiadiAuth`: loopback, the trusted tailnet and the two shared
 * tokens as before, then a person's token by role. Null to proceed, or the
 * response to return. A known person without the tier gets 403 naming their
 * role, not a 401 that reads as a wrong token.
 *
 *   const denied = await requireApiAccess(request, { write: true });
 *   if (denied) return denied;
 *
 * `readOnly` marks a GET that needs the write tier for WHAT it reads (a live
 * terminal, a running job), not for anything it changes. Through the cookie
 * such a GET keeps the person's full tier: a foreign page can navigate the
 * browser to it but cannot read the answer, and there is nothing to trigger.
 * Without it, Guillaume signed in at /me as an admin got 403 from
 * /api/tide/peek on 2026-09-21.
 */
export async function requireApiAccess(request: Request, options: { write?: boolean; readOnly?: boolean } = {}): Promise<Response | null> {
  const write = options.write === true;
  const denied = requireMiadiAuth(request, { write });
  if (!denied) return null;
  const access = await personAccess(request, options.readOnly ? "POST" : request.method);
  if (!access) return denied;
  if (allows(access.tier, write)) return null;
  return forbidden(access, write);
}

/**
 * Would a write from this caller be admitted? For the `capabilities` answers a
 * page asks for on a GET before offering a button that POSTs.
 */
export async function mayWrite(request: Request): Promise<boolean> {
  if (requireMiadiAuth(request, { write: true }) === null) return true;
  return (await personAccess(request, "POST"))?.tier === "write";
}

/** The 403 for a person whose role does not reach this route. */
export function forbidden(access: PersonAccess, write: boolean): Response {
  const role = access.identity.person.role;
  const reach = access.tier === "read" ? "reads the API but does not write to it" : "has no API access";
  return NextResponse.json(
    {
      error: "Forbidden",
      message: `Your role (${role}) ${reach}. ${write ? "Writing" : "Reading"} here needs ${write ? "an admin" : "a role that reads the API (an admin turns it on in /admin → Config → Reads the API)"}.`,
    },
    { status: 403, headers: { "cache-control": "no-store" } },
  );
}

/**
 * Drop-in for the per-route `validateToken(request, requireWriter)` helpers:
 * the Bearer token is a legacy token of the tier, or a person's token whose
 * role reaches it.
 */
export async function validateApiToken(request: Request, requireWriter = false): Promise<boolean> {
  const token = bearerToken(request);
  if (requireWriter ? isWriterToken(token) : isReaderToken(token)) return true;
  const access = await personAccess(request);
  return access !== null && allows(access.tier, requireWriter);
}

/** True when the request may write: the writer token, or a person whose role writes. */
export function isWriterRequest(request: Request): Promise<boolean> {
  return validateApiToken(request, true);
}

/** True when the request may read: a reader-tier token, or a person whose role reads. */
export function isReaderRequest(request: Request): Promise<boolean> {
  return validateApiToken(request, false);
}

/**
 * The tier one token carries, legacy tokens first. For callers that hold a
 * token rather than a request: the NCP studio's server actions read theirs
 * from a cookie.
 */
export async function tierOfToken(token: string | null | undefined): Promise<ApiTier | null> {
  if (!token) return null;
  if (isWriterToken(token)) return "write";
  if (isReaderToken(token)) return "read";
  const person = await personFrom(token);
  return person ? tierOfIdentity(person) : null;
}

/** The tier this request carries, legacy tokens first. For routes that branch on it. */
export async function apiTierOf(request: Request): Promise<ApiTier | null> {
  const token = bearerToken(request);
  if (isWriterToken(token)) return "write";
  if (isReaderToken(token)) return "read";
  return (await personAccess(request))?.tier ?? null;
}
