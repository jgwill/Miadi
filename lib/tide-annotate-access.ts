import { NextResponse } from "next/server"
import { requireApiAccess } from "@/lib/api-access"
import { identityOf, may, type Identity } from "@/lib/identity"

/**
 * Who may fetch and mark an agent's reply, and as whom.
 *
 * A request that presents a person's token (Authorization, x-miadi-token, or
 * the cookie signing in at /me sets) is judged as that person: admitted when
 * they hold `tide_annotate`, from their role or given to them alone in
 * /admin → Additional permissions, and refused otherwise. Their marks carry
 * their own id and name. This is how a companion such as Mia annotates
 * without being an admin (Episode 339, 2026-09-21).
 *
 * Any other request passes the writer-tier gate exactly as before: writer
 * token, loopback, tailnet. Its author is then asserted by the tailnet
 * identity or the request body.
 *
 * Delivering a review and pressing Enter are not covered: /deliver keeps its
 * own writer-tier gate.
 */
export type AnnotateAccess = { person: Identity | null; response?: undefined } | { response: Response }

export async function annotateAccess(req: Request): Promise<AnnotateAccess> {
  const identity = await identityOf(req).catch(() => null)
  if (identity && !identity.system) {
    if (await may(identity, "tide_annotate")) return { person: identity }
    return {
      response: NextResponse.json(
        { error: `${identity.person.name} does not hold "Annotate agent replies"; an admin gives it in /admin → Additional permissions` },
        { status: 403 },
      ),
    }
  }
  const denied = await requireApiAccess(req, { write: true })
  if (denied) return { response: denied }
  return { person: null }
}
