import { isTrustedTailnetRequest } from "@/lib/api-gate"
import { isWriterRequest, personAccess } from "@/lib/api-access"
import { identityOf, type Identity } from "@/lib/identity"
import type { PreparedActor, PreparedViewer } from "@/lib/tide-prepared"
import { viewerServed } from "@/lib/session-reach"

/**
 * Who a request to /api/tide/prepared comes from (jgwill/Miadi#1022).
 *
 * A viewer is a named person (a person token, or the /me cookie) or software holding the writer
 * token. The tailnet and loopback name nobody, so they are shown no record. An actor is who a
 * record says prepared, started or withdrew it.
 */

/** The named person behind the request, or null. The two shared tokens name nobody. */
export async function preparedPerson(req: Request): Promise<Identity | null> {
  const presented = await identityOf(req).catch(() => null)
  if (presented && !presented.system) return presented
  return (await personAccess(req, "POST").catch(() => null))?.identity ?? null
}

export async function preparedViewer(req: Request): Promise<{ viewer: PreparedViewer; person: Identity | null } | null> {
  const person = await preparedPerson(req)
  if (person) {
    // An agent sees what is prepared for each person who lets it start sessions (jgwill/Miadi#1203).
    const starts = ((await viewerServed(person.person.id).catch(() => null)) ?? []).filter((s) => s.start).map((s) => s.person_id)
    return { viewer: { person: person.person.id, ...(starts.length ? { on_behalf_of: starts } : {}) }, person }
  }
  if (await isWriterRequest(req)) return { viewer: { writer: true }, person: null }
  return null
}

export async function preparedActor(req: Request): Promise<PreparedActor> {
  const person = await preparedPerson(req)
  if (person) return { kind: "person", id: person.person.id, name: person.person.name }
  if (isTrustedTailnetRequest(req)) {
    const login = req.headers.get("tailscale-user-login")?.trim().toLowerCase()
    if (login) return { kind: "tailnet", id: login, name: req.headers.get("tailscale-user-name")?.trim() || login }
  }
  return { kind: "writer token" }
}
