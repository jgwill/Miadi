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
  /** For an agent: the persons it serves, with the reach of their sessions each chose for it (jgwill/Miadi#1203). */
  serves?: Array<{ person_id: string; reach: string | null }>;
}

/** Miadi could not be asked: not the same answer as "this token is nobody's". */
export class MiadiUnavailable extends Error {}

/**
 * How long one sign-in keeps asking Miadi before it says Miadi could not be reached.
 * Miadi on :3335 restarts for a deploy or a dependency refresh, and answers slowly
 * or with a 5xx for a while: one 10 s attempt turned those minutes into a refusal.
 * The whole budget stays under the Cloudflare tunnel's 100 s origin timeout.
 */
export interface IdentifyRetry {
  /** Total time across every attempt, in ms. */
  budgetMs: number;
  /** One attempt's timeout, in ms. */
  attemptMs: number;
  /** Pauses between attempts, in ms; the last one repeats until the budget is spent. */
  pausesMs: number[];
}

export const IDENTIFY_RETRY: IdentifyRetry = {
  budgetMs: Number(process.env.MIADI_CONNECTOR_IDENTIFY_BUDGET_MS) || 75_000,
  attemptMs: 20_000,
  pausesMs: [500, 1_000, 2_000, 3_000, 5_000],
};

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export function identifyThroughMiadi(miadiUrl: string, fetchImpl: typeof fetch = fetch, retry: IdentifyRetry = IDENTIFY_RETRY) {
  return async (token: string): Promise<MiadiPerson | null> => {
    if (!token || token.length < 16) return null;
    const deadline = Date.now() + retry.budgetMs;
    let res: Response | undefined;
    let last = "";
    for (let attempt = 0; ; attempt++) {
      const left = deadline - Date.now();
      try {
        res = await fetchImpl(`${miadiUrl}/api/identity/me`, {
          headers: { accept: "application/json", authorization: `Bearer ${token}` },
          signal: AbortSignal.timeout(Math.max(1_000, Math.min(retry.attemptMs, left))),
        });
        if (res.status < 500) break;
        last = `Miadi answered ${res.status}`;
        res = undefined;
      } catch (error) {
        last = error instanceof Error ? error.message : String(error);
      }
      const wait = retry.pausesMs[Math.min(attempt, retry.pausesMs.length - 1)] ?? 0;
      if (Date.now() + wait >= deadline) throw new MiadiUnavailable(`${last} (${attempt + 1} attempts over ${Math.round(retry.budgetMs / 1000)} s)`);
      await pause(wait);
    }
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
      ...(Array.isArray(me.relations?.serves)
        ? {
            serves: me.relations.serves
              .filter((s: any) => typeof s?.person_id === "string")
              .map((s: any) => ({ person_id: String(s.person_id), reach: typeof s.sessions?.reach === "string" ? s.sessions.reach : null })),
          }
        : {}),
    };
  };
}
