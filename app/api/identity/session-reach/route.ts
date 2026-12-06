import { NextResponse } from "next/server"
import { personFromNode, type SessionReach } from "@medicine-wheel/community-identity"
import { tideAccountAddress } from "@miadi/tide-contract"
import { factoryAccount } from "@/lib/cockpit-accounts"
import { audit, requireIdentity, seatHolderNodes } from "@/lib/identity"
import { onThisHost, reachedBy, reachesOf, sayReach, statementFrom } from "@/lib/session-reach"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

const noStore = { "cache-control": "no-store" }

/**
 * What a person holds toward other persons' sessions, and what others hold toward theirs
 * (jgwill/Miadi#1165; M6 part 5, rispecs/community/10-trust-between-accounts.spec.md).
 *
 * GET answers both directions for the signed-in person: who reaches their sessions and whose
 * sessions they reach, each with its capability, its state, the words it was said in and who
 * said it. A witness is always listed to the person witnessed. It also names the persons who
 * hold an account on this host, whom a relation can be given to.
 *
 * POST says one relation as the signed-in person: { holder_id, kind: "session_witness" |
 * "session_full", words } gives it; { holder_id, state: "ended" | "paused" } ends or pauses
 * it. `target_id` names the person whose sessions are reached when it is not the speaker:
 * the wheel admits it only from the one who answers for that person. A holder ends a relation
 * they hold with { holder_id: <their own id>, target_id, state: "ended" }. Nobody's role says a
 * relation for someone else (M6 D1, D2).
 */
export async function GET(request: Request) {
  const gate = await requireIdentity(request)
  if (gate.response) return gate.response
  const host = factoryAccount().host
  if (gate.identity.system) return NextResponse.json({ host, reached_by: [], reaches: [], people: [], note: "A shared token holds no relation. Sign in as a person." }, { headers: noStore })
  const me = gate.identity.person
  try {
    const [toward, from, nodes] = await Promise.all([reachedBy(me.id), reachesOf(me.id), seatHolderNodes()])
    const people = new Map(nodes.flatMap((node) => { const person = personFromNode(node); return person ? [[person.id, person] as const] : [] }))
    const named = (id: string | undefined) => (id ? { id, name: people.get(id)?.name ?? id } : undefined)
    const line = (reach: SessionReach, other: string) => ({
      person: named(other)!,
      state: reach.state,
      grants: reach.grants.map((grant) => ({ kind: grant.kind, scope: grant.scope, since: grant.since, granted_by: named(grant.granted_by) })),
      words: reach.words,
      stated_by: named(reach.stated_by),
      state_set_by: named(reach.state_set_by),
      since: reach.since,
    })
    const offered = [...people.values()]
      .filter((person) => person.id !== me.id && person.status === "active" && onThisHost(person))
      .map((person) => ({ id: person.id, name: person.name, being: person.being, accounts: (person.local_accounts ?? []).filter((a) => a.host === host).map((a) => tideAccountAddress(a)) }))
      .sort((a, b) => a.name.localeCompare(b.name))
    return NextResponse.json(
      {
        host,
        me: { id: me.id, name: me.name, accounts: (me.local_accounts ?? []).filter((a) => a.host === host).map((a) => tideAccountAddress(a)) },
        reached_by: toward.map((reach) => line(reach, reach.holder_id)),
        reaches: from.map((reach) => line(reach, reach.target_id)),
        people: offered,
      },
      { headers: noStore },
    )
  } catch (err) {
    return NextResponse.json({ error: `The wheel did not answer: ${err instanceof Error ? err.message : String(err)}`, store: "chronicle-wheel" }, { status: 502, headers: noStore })
  }
}

export async function POST(request: Request) {
  const gate = await requireIdentity(request)
  if (gate.response) return gate.response
  if (gate.identity.system) return NextResponse.json({ error: "A shared token says no relation. Sign in as a person." }, { status: 403, headers: noStore })
  const statement = statementFrom(await request.json().catch(() => null))
  if (!statement) return NextResponse.json({ error: "holder_id is required: the person who reaches the sessions." }, { status: 400, headers: noStore })
  const written = await sayReach(gate.identity.person, statement)
  if (!written.ok) return NextResponse.json({ error: written.error }, { status: written.status, headers: noStore })
  await audit(
    gate.identity,
    "person.updated",
    { type: "person", id: written.reach.target_id },
    { session_reach: { holder: written.reach.holder_id, state: written.reach.state, grants: written.reach.grants.map((g) => `${g.kind} ${g.scope}`), replaced: written.replaced } },
    request,
  )
  return NextResponse.json({ reach: written.reach, replaced: written.replaced }, { status: written.replaced ? 200 : 201, headers: noStore })
}
