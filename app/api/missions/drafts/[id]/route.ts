import { NextResponse } from "next/server"
import { draftMissionOf } from "@/lib/mission-drafts"
import { readerOf } from "@/lib/tide-drafts-access"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "cache-control": "no-store, private" } })

/** Factory Mission read-back. A terminal draft grant gives no access to this entity. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const person = await readerOf(req)
  if (!person) return json({ error: "Sign in to read this mission." }, 401)
  const { id } = await params
  try {
    const mission = draftMissionOf(id, person.person.id)
    return mission ? json({ mission }) : json({ error: "No such mission." }, 404)
  } catch (error) {
    console.error("[missions/drafts] could not read the record", error instanceof Error ? error.message : error)
    return json({ error: "The mission could not be read." }, 502)
  }
}
