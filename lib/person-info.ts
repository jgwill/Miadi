/**
 * What the Miadi doors say about a `miadi-person:` address (jgwill/Miadi#1058).
 *
 * A visitor learns nothing: the address read back, unresolved. A person signed in
 * learns what the wheel's directory already shows any signed-in caller
 * (`GET /api/identity/people`): the name and whether they are human or an agent.
 * Never an email, a role, a token or a circle. A deactivated person reads as
 * unresolved. No page shows one person yet, so the chip points at the identity
 * record, which an admin reads.
 */

import type { ArtefactInfo } from "@miadi/reference-ui"
import { personFromNode } from "@medicine-wheel/community-identity"
import { seatHolderNodes } from "@/lib/identity"
import { personRecordRoute, type ParsedPersonUri } from "@/app/chronicle/lib/dsl"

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
  return { kind: "person", id: parsed.id, exists: true, title: person.name, being, route: personRecordRoute(parsed.id) }
}
