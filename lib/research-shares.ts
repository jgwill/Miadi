/**
 * Shares on the inquiry shelf, as Miadi reads them from the wheel: the talking
 * circles a reader sits in now, read on every read so that a member who joins
 * reads from that moment and one who leaves stops on the next read, and the
 * circle or person a share names, checked before the owner shares.
 * jgwill/Miadi#1005.
 */

import { circleFromNode, circlesOf, membersOf, personFromNode } from "@medicine-wheel/community-identity"
import { wheel } from "@/lib/wheel"

/** The talking circles this person sits in now. */
export async function readerCircles(personId: string): Promise<string[]> {
  const edges = (await wheel().edges.list({ limit: "all" })).items
  return circlesOf(personId, edges).map((m) => m.circle_id)
}

export type ShareTargetCheck =
  | { ok: true; target: { circle: string; name: string } | { person_id: string; name: string } }
  | { ok: false; status: number; error: string; message: string }

/**
 * Whom the owner may share with: a circle that exists and that they sit in (an admin shares with any),
 * or a person who exists, is not deactivated and is not themselves.
 */
export async function checkShareTarget(sharer: { id: string; role?: string }, body: { circle_id?: unknown; person_id?: unknown }): Promise<ShareTargetCheck> {
  const circleId = typeof body.circle_id === "string" ? body.circle_id.trim().replace(/^miadi-circle:(\/\/)?/, "") : ""
  const personId = typeof body.person_id === "string" ? body.person_id.trim() : ""
  if (!!circleId === !!personId) return { ok: false, status: 400, error: "invalid_input", message: "Name one circle (circle_id) or one person (person_id)." }
  if (circleId) {
    const circle = circleFromNode(await wheel().nodes.get(circleId).catch(() => null))
    if (!circle) return { ok: false, status: 404, error: "not_found", message: `No circle ${circleId}.` }
    if (sharer.role !== "admin") {
      const edges = (await wheel().edges.list({ limit: "all" })).items
      if (!membersOf(circle.id, edges).some((m) => m.person_id === sharer.id)) {
        return { ok: false, status: 403, error: "forbidden", message: `You do not sit in ${circle.name}, so you do not share into it.` }
      }
    }
    return { ok: true, target: { circle: circle.id, name: circle.name } }
  }
  if (personId === sharer.id) return { ok: false, status: 400, error: "invalid_input", message: "The folder is already yours." }
  const person = personFromNode(await wheel().nodes.get(personId).catch(() => null))
  if (!person) return { ok: false, status: 404, error: "not_found", message: `No person ${personId}.` }
  if (person.status === "deactivated") return { ok: false, status: 409, error: "deactivated", message: `${person.name} is deactivated.` }
  return { ok: true, target: { person_id: person.id, name: person.name } }
}
