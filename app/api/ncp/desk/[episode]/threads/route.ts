// GET  /api/ncp/desk/<episode>/threads[?author=<key>]
//      the story's threads: the episode's `creative` threads, with their beats.
// POST /api/ncp/desk/<episode>/threads[?author=<key>]
//      { act: "open", thread, wanted_result, current_reality }  a new creative thread, in the author's words
//      { act: "beat", code, cardId, what? }                     one of the author's cards as a beat of a story thread
//
// The desk's side of the threads door (Episode 560, B2): it opens only creative
// threads and adds only the author's own cards, as the desk's author. The
// threads door checks the card and lands threads.yaml. Ref: jgwill/Miadi#780.
import { threadDoor, ThreadDoorError } from "@/app/chronicle/lib/threads-door"
import { readThreads } from "@/app/chronicle/lib/threads"
import { deskCaller, deskErrorResponse, noStore } from "@/app/ncp/desk/lib/caller"
import { currentRevision } from "@miadi/authors-desk"
import { DeskError, readDesk, resolveDeskEpisode } from "@/app/ncp/desk/lib/desk-store"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

type Context = { params: Promise<{ episode: string }> }

const today = () => new Date().toISOString().slice(0, 10)
const text = (value: unknown) => (typeof value === "string" ? value.trim() : "")

export async function GET(request: Request, { params }: Context) {
  try {
    const { episode: ref } = await params
    const caller = await deskCaller(request, new URL(request.url).searchParams.get("author"))
    if (!caller.read) throw new DeskError(403, "The desk takes a reader of the story studio.")
    const episode = resolveDeskEpisode(ref)
    const record = readThreads(episode.name)
    return noStore({
      address: episode.address,
      keeper: record?.keeper ?? null,
      threads: (record?.threads ?? []).filter((t) => t.domain === "creative"),
      others: (record?.threads ?? []).filter((t) => t.domain !== "creative").length,
    })
  } catch (error) {
    return deskErrorResponse(error)
  }
}

export async function POST(request: Request, { params }: Context) {
  try {
    const { episode: ref } = await params
    const caller = await deskCaller(request, new URL(request.url).searchParams.get("author"))
    if (!caller.write) throw new DeskError(403, "Only the desk's author writes the story's threads from here.")
    const episode = resolveDeskEpisode(ref)
    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
    if (!body) throw new DeskError(400, "Send the act as JSON.")
    const { desk } = readDesk(episode, caller.key)
    const by = caller.person?.name ?? desk?.author ?? caller.key

    if (body.act === "open") {
      const result = await threadDoor(
        episode.name,
        {
          act: "open",
          keeper: desk?.author ?? by,
          thread: {
            code: "",
            thread: text(body.thread),
            wanted_result: text(body.wanted_result),
            current_reality: text(body.current_reality),
            state: "emerging",
            opened_at: today(),
            domain: "creative",
          },
        },
        by,
      )
      return noStore(result, 201)
    }

    if (body.act === "beat") {
      const code = text(body.code)
      const thread = readThreads(episode.name)?.threads.find((t) => t.code === code)
      if (!thread) throw new DeskError(404, `No thread ${code} in ${episode.address}.`)
      if (thread.domain !== "creative") throw new DeskError(422, `${code} is a ${thread.domain} thread; the desk adds cards to the story's threads only.`)
      const card = desk?.cards.find((c) => c.id === text(body.cardId))
      if (!card) throw new DeskError(404, `Your desk has no card ${text(body.cardId)}.`)
      const rev = currentRevision(card)
      const what = text(body.what) || rev?.title?.trim() || rev?.text.split(/\r?\n/).find((l) => l.trim())?.trim().slice(0, 200) || card.id
      const result = await threadDoor(
        episode.name,
        { act: "beat", code, ref: `${episode.address}/desk/${caller.key}.desk.json#${card.id}`, at: today(), what: what.slice(0, 500) },
        by,
      )
      return noStore(result, 201)
    }

    throw new DeskError(400, '`act` is "open" or "beat".')
  } catch (error) {
    if (error instanceof ThreadDoorError) return noStore({ error: "refused", message: error.message }, error.status)
    return deskErrorResponse(error)
  }
}
