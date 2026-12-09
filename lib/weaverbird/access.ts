/**
 * Who opens a drawing in Weaverbird (rispecs/weaverbird/SPEC.md, D1).
 *
 * The factory's own identity, as `GET /api/identity/me` reads it (`lib/identity.ts`): a
 * person's token in `Authorization: Bearer`, `x-miadi-token` or the identity cookie, or one of
 * the two shared tokens. No token is 401 "Sign in first", whatever network the request came
 * from: loopback and the tailnet open nothing here, so the gate means the same on a tailnet
 * name and on a public one, which Guillaume has not chosen yet.
 *
 * A person opens drawings when they hold `weaverbird_read` (given alone in /admin, or held by
 * an admin's `*`), or when their token reads the API (`api_tier` read or write in /me). The
 * shared tokens read the API, so they pass. Anyone else is 403 naming their role and what
 * would admit them.
 */

import { NextResponse } from "next/server"
import { tierOfIdentity } from "@/lib/api-access"
import { may, requireIdentity, type Identity } from "@/lib/identity"

export const WEAVERBIRD_READ = "weaverbird_read"

export type WeaverbirdAccess = { identity: Identity; response?: undefined } | { identity?: undefined; response: Response }

export async function requireWeaverbirdReader(request: Request): Promise<WeaverbirdAccess> {
  const gate = await requireIdentity(request)
  if (gate.response) return { response: gate.response }
  const identity = gate.identity
  if (identity.system) return { identity }
  if (await may(identity, WEAVERBIRD_READ)) return { identity }
  if ((await tierOfIdentity(identity)) !== null) return { identity }
  return {
    response: NextResponse.json(
      {
        error: "Forbidden",
        message: `Your role (${identity.person.role}) does not open drawings in Weaverbird. An admin gives "Open drawings in Weaverbird" (${WEAVERBIRD_READ}) in /admin, or the API read tier to your role.`,
        permission: WEAVERBIRD_READ,
      },
      { status: 403, headers: { "cache-control": "no-store" } },
    ),
  }
}
