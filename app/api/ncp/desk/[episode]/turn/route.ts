// GET /api/ncp/desk/<episode>/turn[?author=<key>]
//
// Whether the agents' turn after the author writes would run now, and why not
// when it would not: the switch, the frame, a story thread, the model key, the
// reach, and the prompt's creative-ready label. It runs nothing. The switch
// itself is the author's, saved with the desk (Episode 560, B4). Ref: jgwill/Miadi#780.
import { deskCaller, deskErrorResponse, noStore } from "@/app/ncp/desk/lib/caller"
import { DeskError, readDesk, resolveDeskEpisode } from "@/app/ncp/desk/lib/desk-store"
import { turnPromptName, turnReadiness } from "@/app/ncp/desk/lib/turn"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

type Context = { params: Promise<{ episode: string }> }

export async function GET(request: Request, { params }: Context) {
  try {
    const { episode: ref } = await params
    const caller = await deskCaller(request, new URL(request.url).searchParams.get("author"))
    if (!caller.read) throw new DeskError(403, "The desk takes a reader of the story studio.")
    const episode = resolveDeskEpisode(ref)
    const { desk } = readDesk(episode, caller.key)
    if (!desk) return noStore({ on: false, ready: false, reason: "There is no desk here yet.", promptName: turnPromptName() })
    const readiness = await turnReadiness(episode, desk, caller)
    return noStore({
      on: !!desk.turn?.on,
      ready: readiness.ready,
      promptName: turnPromptName(),
      ...(readiness.ready ? { prompt: readiness.prompt.address } : { reason: readiness.reason }),
    })
  } catch (error) {
    return deskErrorResponse(error)
  }
}
