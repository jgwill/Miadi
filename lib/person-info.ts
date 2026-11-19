/**
 * What the Miadi doors say about a `miadi-person:` address (jgwill/Miadi#1058).
 *
 * A visitor learns nothing: the address read back, unresolved. A person signed in
 * learns what the wheel's directory already shows any signed-in caller
 * (`GET /api/identity/people`): the name and whether they are human or an agent.
 * Never an email, a role, a token or a circle. A deactivated person reads as
 * unresolved. The chip opens the person's page, `/people/<id>`, which adds the
 * circles the reader shares with them (lib/person-page.ts, jgwill/Miadi#1061).
 */

import type { ArtefactInfo } from "@miadi/reference-ui"
import { personFromNode } from "@medicine-wheel/community-identity"
import { seatHolderNodes } from "@/lib/identity"
import type { ParsedPersonUri } from "@/app/chronicle/lib/dsl"

/** Where one person is read in this app. */
export const personPageRoute = (id: string) => `/people/${encodeURIComponent(id)}`

const unknown = (id: string): ArtefactInfo => ({ kind: "person", id, exists: false })

export async function personInfoOf(
  parsed: Pick<ParsedPersonUri, "id">,
  options: { signedIn: boolean; holders?: () => Promise<unknown[]> },
): Promise<ArtefactInfo> {
  if (!options.signedIn) return unknown(parsed.id)
  let nodes: unknown[]
  try {
    nodes = await (options.holders ?? seatHolderNodes)()
  } catch {
    // A wheel that cannot be asked has said nothing about this person.
    return unknown(parsed.id)
  }
  const node = nodes.find((n) => (n as { id?: unknown }).id === parsed.id)
  const person = node ? personFromNode(node as Parameters<typeof personFromNode>[0]) : null
  if (!person || person.status === "deactivated" || typeof person.name !== "string") return unknown(parsed.id)
  const being = (person as { being?: unknown }).being === "agent" ? "agent" : "human"
  return { kind: "person", id: parsed.id, exists: true, title: person.name, being, route: personPageRoute(parsed.id) }
}
