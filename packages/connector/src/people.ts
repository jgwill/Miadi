/**
 * Who a Miadi person token belongs to, answered by Miadi itself:
 * GET /api/identity/me with the token as Bearer. The answer carries the
 * person, their role, their API tier (`write`, `read` or none, lib/api-access.ts
 * in Miadi) and their permissions. The connector applies that same tier to
 * every tool, so a person reaches through it exactly what they reach in Miadi.
 */
import type { Person } from "./oauth.js";

export type ApiTier = "write" | "read" | null;

export interface MiadiPerson extends Person {
  role?: string;
  api_tier: ApiTier;
  permissions: string[];
}

/** Miadi could not be asked: not the same answer as "this token is nobody's". */
export class MiadiUnavailable extends Error {}

export function identifyThroughMiadi(miadiUrl: string, fetchImpl: typeof fetch = fetch) {
  return async (token: string): Promise<MiadiPerson | null> => {
    if (!token || token.length < 16) return null;
    let res: Response;
    try {
      res = await fetchImpl(`${miadiUrl}/api/identity/me`, {
        headers: { accept: "application/json", authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(10_000),
      });
    } catch (error) {
      throw new MiadiUnavailable(error instanceof Error ? error.message : String(error));
    }
    if (res.status >= 500) throw new MiadiUnavailable(`Miadi answered ${res.status}`);
    if (!res.ok) return null;
    const me: any = await res.json().catch(() => null);
    if (!me?.person?.id) return null;
    return {
      id: String(me.person.id),
      name: String(me.person.name ?? me.person.id),
      token,
      role: me.person.role,
      api_tier: me.api_tier === "write" || me.api_tier === "read" ? me.api_tier : null,
      permissions: Array.isArray(me.permissions) ? me.permissions.map(String) : [],
    };
  };
}
