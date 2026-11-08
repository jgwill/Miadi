// GET /api/ncp/desk/<episode>/latest[?author=<key>]
//
// The rows of the desk's "Latest" panel, newest day first: the beats of every
// thread record the desk can read, the suggestions that reached this desk, and
// the proposals that name its episode. `lastOpened` is when the author last
// opened this desk before now; the call itself records this opening, for the
// desk's own author only. Ref: jgwill/Miadi#780.
import { deskCaller, deskErrorResponse, noStore } from "@/app/ncp/desk/lib/caller"
import { DeskError, readDesk, resolveDeskEpisode } from "@/app/ncp/desk/lib/desk-store"
import { lastOpened, latestRows, markOpened } from "@/app/ncp/desk/lib/latest"
import { proposalsFor } from "@/app/ncp/desk/lib/proposals"

export const dynamic = "force-dynamic"

type Context = { params: Promise<{ episode: string }> }

export async function GET(request: Request, { params }: Context) {
  try {
    const { episode: ref } = await params
    const caller = await deskCaller(request, new URL(request.url).searchParams.get("author"))
    if (!caller.read) throw new DeskError(403, "The desk takes a reader of the story studio.")
    const episode = resolveDeskEpisode(ref)
    const now = new Date().toISOString()
    // Only the desk's author opening it moves "since you last opened".
    const previous = caller.write ? markOpened(episode, caller.key, now) : lastOpened(episode, caller.key)
    const { desk } = readDesk(episode, caller.key)
    return noStore({ now, lastOpened: previous, rows: latestRows(desk, proposalsFor(episode)) })
  } catch (error) {
    return deskErrorResponse(error)
  }
}
