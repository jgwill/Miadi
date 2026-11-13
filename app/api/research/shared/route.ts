/**
 * GET /api/research/shared — what other people shared with the signed-in person or with a circle
 * they sit in now: how many, and each report's title, owner, date and the routes it reaches them by.
 * The same reading as the Shared tab of /research, without the rest of it, for /me's "Shared with
 * you (n)". Their circles are read from the wheel on this read. jgwill/Miadi#1005.
 */

import { NextResponse } from "next/server"
import { personAccess } from "@/lib/api-access"
import { sharedWithPerson } from "@/lib/research"
import { readerCircles } from "@/lib/research-shares"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

const noStore = { "cache-control": "no-store" }

export async function GET(request: Request) {
  const access = await personAccess(request, "POST")
  if (!access || access.identity.system) return NextResponse.json({ error: "sign_in", message: "Sign in at /me to see what is shared with you." }, { status: 401, headers: noStore })
  const { id } = access.identity.person
  try {
    const { shared, notes } = await sharedWithPerson({ id }, { circles: () => readerCircles(id) })
    const items = shared.map((s) => ({ artefact: s.artefact, title: s.title, ...(s.owner ? { owner: s.owner } : {}), ...(s.at ? { at: s.at } : {}), routes: s.access?.routes ?? [] }))
    return NextResponse.json({ count: items.length, items, notes, href: "/research#shared" }, { headers: noStore })
  } catch (error) {
    return NextResponse.json({ error: "read_failed", message: error instanceof Error ? error.message : String(error) }, { status: 500, headers: noStore })
  }
}
