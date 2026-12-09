/**
 * GET /api/circles/{id}/shared — the reports on the inquiry shelf shared with this circle now, for
 * its members (and Miadi's write tier): each one's title, owner, who shared it and when. This is how
 * a circle is told of a share: its own page lists it. Anyone else gets 403, since only its members
 * read what is shared with it. jgwill/Miadi#1005.
 */

import { NextResponse } from "next/server"
import { circleFromNode, membersOf } from "@medicine-wheel/community-identity"
import { personAccess } from "@/lib/api-access"
import { sharedWithCircle } from "@/lib/research"
import { wheel } from "@/lib/wheel"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

const noStore = { "cache-control": "no-store" }

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const access = await personAccess(request, "POST")
  if (!access || access.identity.system) return NextResponse.json({ error: "sign_in", message: "Sign in at /me to see what is shared with this circle." }, { status: 401, headers: noStore })
  const { id } = await context.params
  const circleId = decodeURIComponent(id).replace(/^miadi-circle:(\/\/)?/, "")
  const me = access.identity.person.id
  try {
    const circle = circleFromNode(await wheel().nodes.get(circleId).catch(() => null))
    if (!circle) return NextResponse.json({ error: "not_found", message: `No circle ${circleId}.` }, { status: 404, headers: noStore })
    const member = membersOf(circle.id, (await wheel().edges.list({ to: circle.id, limit: "all" })).items).some((m) => m.person_id === me)
    if (!member && access.tier !== "write") return NextResponse.json({ error: "forbidden", message: `What is shared with ${circle.name} is read by its members.` }, { status: 403, headers: noStore })
    const items = await sharedWithCircle(circle.id)
    return NextResponse.json({ circle: { id: circle.id, name: circle.name }, count: items.length, items, read_with: "/research#shared" }, { headers: noStore })
  } catch (error) {
    return NextResponse.json({ error: "read_failed", message: error instanceof Error ? error.message : String(error) }, { status: 500, headers: noStore })
  }
}
