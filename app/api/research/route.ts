/**
 * GET /api/research — the signed-in person's research: their shelf folders and
 * connector records as threads, each record with its own state words, and the
 * requests awaiting approval (all of them for a person who may approve, their
 * own otherwise), and what other people shared with them or with a circle they sit in
 * (`shared`, each with the routes it reaches them by). jgwill/Miadi#879, jgwill/Miadi#1005.
 * `shelf_github` says who this app opens the shelf's issues as: the account, the
 * credential's source by name, push access, when it was read (jgwill/Miadi#1260).
 */

import { NextResponse } from "next/server"
import { personAccess } from "@/lib/api-access"
import { readResearch } from "@/lib/research"
import { circleEpisodeOf, circleNameOf, readerCircles } from "@/lib/research-shares"
import { shelfIdentityCached } from "@/lib/research-shelf-identity"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

export async function GET(request: Request) {
  // Read as for a write: a cookie-signed admin keeps the tier that lets them see every pending decision.
  const access = await personAccess(request, "POST")
  if (!access || access.identity.system) {
    return NextResponse.json(
      { error: "sign_in", message: "My Research belongs to a person: sign in at /me with your Miadi person token." },
      { status: 401, headers: { "cache-control": "no-store" } },
    )
  }
  const { id, name } = access.identity.person
  try {
    const [reading, shelf_github] = await Promise.all([
      readResearch({ id, name }, { mayApprove: access.tier === "write", circles: () => readerCircles(id), circleName: circleNameOf, circleEpisode: circleEpisodeOf }),
      shelfIdentityCached().catch(() => undefined),
    ])
    return NextResponse.json({ ...reading, ...(shelf_github ? { shelf_github } : {}) }, { headers: { "cache-control": "no-store" } })
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : String(error) }, { status: 500, headers: { "cache-control": "no-store" } })
  }
}
