import { NextRequest, NextResponse } from "next/server"
import { ANNOTATE_TARGET_PATTERN, assertVesselDoc, resolveVesselRoot } from "@miadi/tide"
import { annotateAccess } from "@/lib/tide-annotate-access"
import { PRESENCE_CLIENTS, PRESENCE_STATES, readPresence, recordPresence, type PresenceClient, type PresenceState } from "@/lib/tide-annotate-presence"

/**
 * Who is writing a note on which block of a pane's reply (jgwill/Miadi#643).
 *
 *   POST {pane, doc, block, state, chars, client, where}
 *     state   writing | kept | left
 *     client  terminal | web
 *     where   where the writer is, as they read it (a tmux pane address)
 *   GET ?pane=<pane>   everyone present on that pane's reply
 *
 * Presence is a person's: the request carries a person's token holding
 * `tide_annotate` (lib/tide-annotate-access.ts), and the entry is signed with
 * that person's id and name. A writer-tier request without a person is
 * refused, since presence without a name says nothing. The words of a note
 * never arrive here: only its length. Stored by lib/tide-annotate-presence.ts.
 */
export async function GET(req: NextRequest) {
  const access = await annotateAccess(req, "tide_annotate", "read")
  if (access.response) return access.response
  const pane = req.nextUrl.searchParams.get("pane") ?? ""
  if (!ANNOTATE_TARGET_PATTERN.test(pane)) return NextResponse.json({ error: "pane is required" }, { status: 400 })
  return NextResponse.json({ pane, presence: await readPresence(pane, resolveVesselRoot()) }, { headers: { "cache-control": "no-store" } })
}

export async function POST(req: NextRequest) {
  const access = await annotateAccess(req)
  if (access.response) return access.response
  if (!access.person) return NextResponse.json({ error: "presence is a person's: send a person token" }, { status: 400 })
  let body: Record<string, unknown>
  try {
    body = (await req.json()) as Record<string, unknown>
  } catch {
    return NextResponse.json({ error: "a JSON body is required" }, { status: 400 })
  }
  const { pane, doc, block, state, chars, client, where } = body
  if (typeof pane !== "string" || !ANNOTATE_TARGET_PATTERN.test(pane)) return NextResponse.json({ error: "pane is required" }, { status: 400 })
  if (!Number.isInteger(block) || (block as number) < 0) return NextResponse.json({ error: "block must be a block number" }, { status: 400 })
  if (!PRESENCE_STATES.includes(state as PresenceState)) return NextResponse.json({ error: `state is one of ${PRESENCE_STATES.join(", ")}` }, { status: 400 })
  if (!PRESENCE_CLIENTS.includes(client as PresenceClient)) return NextResponse.json({ error: `client is one of ${PRESENCE_CLIENTS.join(", ")}` }, { status: 400 })
  const length = Number.isInteger(chars) && (chars as number) >= 0 ? Math.min(chars as number, 1_000_000) : 0
  const place = typeof where === "string" ? where.replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, 120) : ""
  let real: string
  try {
    real = await assertVesselDoc(doc)
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "doc is not a fetched reply" }, { status: 400 })
  }
  const presence = await recordPresence({
    person_id: access.person.person.id,
    person_name: access.person.person.name,
    client: client as PresenceClient,
    where: place || (client === "web" ? "the cockpit" : "a terminal"),
    pane,
    doc: real,
    block: block as number,
    state: state as PresenceState,
    chars: length,
  }, resolveVesselRoot())
  return NextResponse.json({ pane, presence })
}
