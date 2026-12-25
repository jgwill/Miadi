// POST /api/ncp/desk/<episode>/crossing[?author=<key>]
//
// Carry the desk's three acts through the NCP studio onto a belt, and keep the
// result beside the desk (`desk/<key>.crossing.json`) so a question taken from
// one of its notes can cite it by address. Ref: jgwill/Miadi#780.
import { landDoorWrite } from "@/lib/chronicle-landing"
import { runCrossing } from "@/app/ncp/desk/lib/crossing"
import { deskCaller, deskErrorResponse, noStore } from "@/app/ncp/desk/lib/caller"
import { DeskError, readDesk, resolveDeskEpisode, writeCrossing } from "@/app/ncp/desk/lib/desk-store"

export const dynamic = "force-dynamic"

type Context = { params: Promise<{ episode: string }> }

export async function POST(request: Request, { params }: Context) {
  try {
    const { episode: ref } = await params
    const caller = await deskCaller(request, new URL(request.url).searchParams.get("author"))
    if (!caller.write) throw new DeskError(403, "The crossing is run by the desk's author.")
    const episode = resolveDeskEpisode(ref)
    const { desk, revision } = readDesk(episode, caller.key)
    if (!desk) throw new DeskError(404, "There is no desk here yet.")
    const crossing = runCrossing(desk, revision, new Date().toISOString())
    writeCrossing(episode, caller.key, crossing)
    const landing = await landDoorWrite({ door: "POST /api/ncp/desk/{episode}/crossing", episode: episode.name, files: [`desk/${caller.key}.crossing.json`], what: `${caller.key}'s desk crossed to a belt`, by: caller.person?.name ?? caller.key })
    return noStore({ ...crossing, landing })
  } catch (error) {
    return deskErrorResponse(error)
  }
}
