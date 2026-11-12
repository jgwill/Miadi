/**
 * Who a Miadi person token belongs to, answered by Miadi itself:
 * GET /api/identity/me with the token as Bearer. The answer carries the
 * person, their role, their API tier (`write`, `read` or none, lib/api-access.ts
 * in Miadi) and their permissions. The connector applies that same tier to
 * every tool, so a person reaches through it exactly what they reach in Miadi.
 */
import type { Person } from "./oauth.js";

export type ApiTier = "write" | "read" | null;

/**
 * A Research Participant seat as Miadi describes it on `/api/identity/me` (jgwill/Miadi#976):
 * the profile it holds, the client profile and grant its credential is bound to, and who answers for it.
 */
export interface Participation {
  profile: { id: string; version: number; label?: string; tools: string[]; never: string[] };
  client_profile: { id: string; version: number; label?: string; provider?: string };
  grant: { id: string; environment?: string; audience: { ref: string; include_linked: boolean }[]; issued_at?: string; expires_at: string };
  accountable_person: { id: string; name: string };
}

export interface MiadiPerson extends Person {
  role?: string;
  api_tier: ApiTier;
  permissions: string[];
  /** Present only for a Research Participant seat. */
  participation?: Participation;
}

/** The header Miadi reads to know a call comes from its connector (lib/connector-attestation.ts in Miadi). */
export const CONNECTOR_KEY_HEADER = "x-miadi-connector-key";

function participationOf(seat: any): Participation | undefined {
  if (!seat || typeof seat !== "object") return undefined;
  const p = seat.profile, c = seat.client_profile, g = seat.grant, a = seat.accountable_person;
  if (typeof p?.id !== "string" || !Array.isArray(p.tools) || typeof c?.id !== "string" || typeof g?.id !== "string" || !Array.isArray(g.audience) || typeof a?.id !== "string") return undefined;
  return {
    profile: { id: p.id, version: Number(p.version), label: p.label, tools: p.tools.map(String), never: Array.isArray(p.never) ? p.never.map(String) : [] },
    client_profile: { id: c.id, version: Number(c.version), label: c.label, provider: c.provider },
    grant: {
      id: g.id,
      environment: g.environment,
      audience: g.audience.filter((e: any) => typeof e?.ref === "string").map((e: any) => ({ ref: String(e.ref), include_linked: e.include_linked === true })),
      issued_at: g.issued_at,
      expires_at: String(g.expires_at),
    },
    accountable_person: { id: a.id, name: String(a.name ?? a.id) },
  };
}

/** Miadi could not be asked: not the same answer as "this token is nobody's". */
export class MiadiUnavailable extends Error {}

export function identifyThroughMiadi(miadiUrl: string, fetchImpl: typeof fetch = fetch, connectorKey?: string) {
  return async (token: string): Promise<MiadiPerson | null> => {
    if (!token || token.length < 16) return null;
    let res: Response;
    try {
      res = await fetchImpl(`${miadiUrl}/api/identity/me`, {
        headers: { accept: "application/json", authorization: `Bearer ${token}`, ...(connectorKey ? { [CONNECTOR_KEY_HEADER]: connectorKey } : {}) },
        signal: AbortSignal.timeout(10_000),
      });
    } catch (error) {
      throw new MiadiUnavailable(error instanceof Error ? error.message : String(error));
    }
    if (res.status >= 500) throw new MiadiUnavailable(`Miadi answered ${res.status}`);
    if (!res.ok) return null;
    const me: any = await res.json().catch(() => null);
    if (!me?.person?.id) return null;
    const participation = me.seat ? participationOf(me.seat) : undefined;
    // A seat whose description cannot be read is not admitted as an ordinary person.
    if (me.seat && !participation) return null;
    return {
      ...(participation ? { participation } : {}),
      id: String(me.person.id),
      name: String(me.person.name ?? me.person.id),
      token,
      role: me.person.role,
      api_tier: me.api_tier === "write" || me.api_tier === "read" ? me.api_tier : null,
      permissions: Array.isArray(me.permissions) ? me.permissions.map(String) : [],
    };
  };
}
