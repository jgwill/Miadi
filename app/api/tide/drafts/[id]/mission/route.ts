import { NextRequest, NextResponse } from "next/server"
import { listDrafts } from "@miadi/tide"
import { createDraftMission, missionFromTerminalDraft } from "@/lib/mission-drafts"
import { DRAFT_ID, readerDraft } from "@/lib/tide-draft-readers"
import { fromAnotherSite, readersCaller } from "@/lib/tide-drafts-access"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "cache-control": "no-store, private" } })

/** The provisional author act for starting a Mission from a saved Tide version (#1274). */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (fromAnotherSite(req)) return json({ error: "Create a mission from Miadi." }, 403)
  const caller = await readersCaller(req)
  if (!caller.person) return json({ error: "Sign in as the draft's author." }, 401)
  if (!caller.author) return json({ error: "The author creates the mission." }, 403)
  const { id } = await params
  if (!DRAFT_ID.test(id)) return json({ error: "No such terminal draft." }, 404)
  const body = await req.json().catch(() => null)
  const version = body?.version
  if (!Number.isSafeInteger(version) || version < 1) return json({ error: "Choose a saved draft version." }, 400)
  const { id: author, name } = caller.person.person
  try {
    const held = missionFromTerminalDraft(author, id)
    if (held?.terminal_draft.version === version) return json({ mission: held, created: false })
    if (held) return json({ error: "A mission already refers to this terminal draft.", mission: held }, 409)
    const raw = (await listDrafts()).find((row) => row.id === id)
    if (!raw) return json({ error: "No open terminal draft with this id." }, 404)
    const draft = readerDraft(raw)
    if (!draft?.preparing || draft.version !== version) return json({ error: "The draft changed. Read its saved version again." }, 409)
    const result = createDraftMission({ id: author, name }, { id, version }, draft.target_session ?? "Mission from a terminal draft")
    if (result.mission.terminal_draft.version !== version) return json({ ...result, error: "A mission already refers to this terminal draft." }, 409)
    return json(result, result.created ? 201 : 200)
  } catch (error) {
    console.error("[tide/drafts/mission] could not create the record", error instanceof Error ? error.message : error)
    return json({ error: "The mission draft could not be saved." }, 502)
  }
}
