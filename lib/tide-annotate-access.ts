import { appendFile } from "node:fs/promises"
import { dirname, join } from "node:path"
import { NextResponse } from "next/server"
import { requireApiAccess } from "@/lib/api-access"
import { identityOf, may, type Identity } from "@/lib/identity"
import { PERMISSION_CATALOG } from "@/lib/community/permissions"
import { sessionGate, type SessionAct } from "@/lib/session-gate"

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
 * Any other request needs the writer-tier token, including over loopback.
 * Its author is then asserted by the tailnet
 * identity or the request body.
 *
 * /deliver asks for `tide_deliver` the same way, and a person pressing Enter
 * after the paste also needs `tide_submit`: delivering and starting the agent
 * are granted separately.
 */
export type AnnotateAccess = { person: Identity | null; response?: undefined } | { response: Response }

/** The 403 for a person who does not hold `permission`, naming it as the admin page does. */
export function notHeld(identity: Identity, permission: string): Response {
  const label = PERMISSION_CATALOG.find((p) => p.id === permission)?.label ?? permission
  return NextResponse.json(
    { error: `${identity.person.name} does not hold "${label}"; an admin gives it in /admin → Additional permissions` },
    { status: 403 },
  )
}

/**
 * `act` says whether the route reads the session or writes to it. What the person holds on
 * the factory's sessions is asked first (lib/session-gate.ts, jgwill/Miadi#1165): nothing
 * answers 404, a witness's write answers 403 "witness: observe only", and a relation that
 * gives the act needs no permission beside it.
 */
export async function annotateAccess(req: Request, permission = "tide_annotate", act: SessionAct = "write"): Promise<AnnotateAccess> {
  const seat = await sessionGate(req, {}, act)
  if (!seat.ok) return { response: seat.response }
  const identity = await identityOf(req).catch(() => null)
  if (identity && !identity.system) {
    if (seat.granted || (await may(identity, permission))) return { person: identity }
    return { response: notHeld(identity, permission) }
  }
  const denied = await requireApiAccess(req, { write: true })
  if (denied) return { response: denied }
  return { person: null }
}

/**
 * Who may read a pane's screen through /api/tide/peek: whoever the write tier admits, and a
 * person who holds `tide_peek`. Null admits; otherwise the refusal to answer with.
 *
 * This is not `tide_annotate`. That one names an agent's last reply, read from its transcript,
 * and people on other Unix accounts hold it. A screen is any pane's, an agent's or a shell's,
 * with whatever was printed there (jgwill/Miadi#938).
 */
export async function peekDenied(req: Request): Promise<Response | null> {
  const denied = await requireApiAccess(req, { write: true, readOnly: true })
  if (!denied) return null
  const identity = await identityOf(req).catch(() => null)
  if (!identity || identity.system) return denied
  return (await may(identity, "tide_peek")) ? null : notHeld(identity, "tide_peek")
}

/**
 * A person's delivery, written beside the reply it carried: who, with which
 * token, into which pane, whether Enter was pressed, and what came back. One
 * JSON line per delivery in the vessel's `deliveries.jsonl`, never the token.
 * Never throws: the paste already happened.
 */
export async function recordDelivery(
  doc: string,
  person: Identity,
  entry: { pane: string; submit: boolean; delivered: boolean; submitted: boolean; held: string | null; count: number },
): Promise<void> {
  const line = {
    at: new Date().toISOString(),
    actor_id: person.person.id,
    actor_name: person.person.name,
    ...(person.credential ? { credential_id: person.credential.id, credential_label: person.credential.label } : {}),
    ...entry,
  }
  try {
    await appendFile(join(dirname(doc), "deliveries.jsonl"), JSON.stringify(line) + "\n", "utf8")
  } catch (err) {
    console.error("[tide] could not record delivery", doc, err)
  }
}
