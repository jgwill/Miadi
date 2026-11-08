// Who may read and answer the explorations, decided once for the doors and the pages.
// On any other host there is no such thing, so a door answers 404 there, with the
// variable unset too. Ref: jgwill/Miadi#966.
import { headers } from "next/headers"
import { NextResponse } from "next/server"
import { isExplorerHost, mayReadExplorations } from "@/lib/explorer-host.mjs"
import { identityOf, type Identity } from "@/lib/identity"
import { currentIdentity } from "@/lib/session"

export const noStore = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "cache-control": "no-store" } })

const refusal = (status: number, error: string, message: string) => noStore({ error, message }, status)

/** The identity at a door, or the answer the door gives instead. */
export async function atTheDoor(request: Request): Promise<{ identity: Identity; response?: undefined } | { identity?: undefined; response: Response }> {
  if (!isExplorerHost(request.headers.get("host"))) return { response: refusal(404, "not_found", "There is no such door on this host.") }
  const identity = await identityOf(request).catch(() => null)
  if (!identity) return { response: refusal(401, "unauthorized", "Sign in first.") }
  if (!mayReadExplorations(identity)) return { response: refusal(403, "forbidden", "The explorations are not open to this person yet.") }
  return { identity }
}

/**
 * An answer is a person's own act. A request that presents a token in a header is a script, and
 * one from another site is not the page: neither writes here, whoever's token it holds.
 */
export function refusedAsNotThePage(request: Request): Response | null {
  if (request.headers.get("authorization") || request.headers.get("x-miadi-token")) {
    return refusal(403, "forbidden", "An answer comes from the page, under the person's own sign-in.")
  }
  const origin = request.headers.get("origin")
  const host = request.headers.get("host")
  let sameHost = false
  try {
    sameHost = !!origin && !!host && new URL(origin).host === host
  } catch {}
  return sameHost ? null : refusal(403, "forbidden", "An answer comes from the page, under the person's own sign-in.")
}

/** For a page: where this person stands. */
export async function atThePage(): Promise<"not-here" | "signed-out" | { notOpen: string } | { identity: Identity }> {
  if (!isExplorerHost((await headers()).get("host"))) return "not-here"
  const identity = await currentIdentity()
  if (!identity) return "signed-out"
  return mayReadExplorations(identity) ? { identity } : { notOpen: identity.person.name }
}
