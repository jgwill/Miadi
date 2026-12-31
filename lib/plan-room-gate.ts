import { NextRequest, NextResponse } from "next/server"
import type { ChangeAnswer, Person } from "@miadi/plan-insight/reading"
import { isRoomKey } from "@miadi/plan-insight/rooms"
import { isTrustedTailnetRequest } from "@/lib/api-gate"
import { isWriterRequest, personAccess, requireApiAccess } from "@/lib/api-access"
import { viewerOf } from "@/lib/cockpit-viewer"
import { identityOf, may } from "@/lib/identity"
import { planRooms } from "@/lib/plan-room-server"
import { sessionGate } from "@/lib/session-gate"
import { notHeld } from "@/lib/tide-annotate-access"

export const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "cache-control": "no-store" } })

/**
 * Who may act on a plan's sessions from its page, settled before the body is read.
 *
 * An answer types into a live agent and an act has Miette write to it, so both carry /api/tide/steer's
 * gate whole: what the person holds on the session, the writer tier, and `tide_submit` for the Enter.
 * There is no request it lets through that the steer route would refuse. The session asked about is the
 * planning session, or Miette's seat when the planning session does not run.
 */
export async function planWriteGate(req: NextRequest, id: string): Promise<{ by: Person | null } | { refused: Response }> {
  const signedIn = viewerOf((await personAccess(req).catch(() => null))?.identity ?? null)
  const writer = async () => {
    const denied = await requireApiAccess(req, { write: true })
    if (denied) return denied
    if (isTrustedTailnetRequest(req) || (await isWriterRequest(req))) return null
    return NextResponse.json({ error: "Unauthorized", message: "Writer token required to answer a plan" }, { status: 401, headers: { "WWW-Authenticate": "Bearer" } })
  }
  if (!signedIn) {
    const refused = await writer()
    if (refused) return { refused }
  }
  if (!isRoomKey(id)) return { refused: json({ error: "that is not the id of a planning session" }, 400) }
  const panes = await planRooms().panes(id)
  const gate = await sessionGate(req, { pane: panes.planner ?? panes.seat }, "write")
  if (!gate.ok) return { refused: gate.response }
  if (signedIn && !gate.granted) {
    const refused = await writer()
    if (refused) return { refused }
  }
  const presented = await identityOf(req).catch(() => null)
  const person = presented ? (presented.system ? null : presented) : ((await personAccess(req).catch(() => null))?.identity ?? null)
  if (person && !gate.granted && !(await may(person, "tide_submit"))) return { refused: await notHeld(person, "tide_submit") }
  return { by: person ? { name: person.person.name, person_id: person.person.id } : null }
}

/** The choices of a body, or null when one of them is not a choice. */
export function changesOf(raw: unknown): ChangeAnswer[] | null {
  if (!Array.isArray(raw)) return null
  const changes: ChangeAnswer[] = []
  for (const c of raw as Record<string, unknown>[]) {
    if (!c || typeof c.code !== "string" || typeof c.note !== "string" || !(c.choice === "take" || c.choice === "leave" || c.choice === null)) return null
    changes.push({ code: c.code, choice: c.choice, note: c.note })
  }
  return changes
}
