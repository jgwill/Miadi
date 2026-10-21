// GET /api/ncp/desk/<episode>/belts?for=<what>[&author=<key>]
//
// The belts the desk opens on demand, for reading beside the writing:
//   for=own                                   the desk's own crossing, by act
//   for=miadi-chronicle:<N>/crossings/<c>/…   a crossing in Backstage (and its reruns)
//   for=miadi-chronicle:<N>/threads.yaml#PTn  the belts made from that thread record, PTn lit
// Ref: jgwill/Miadi#780.
import { parseMiadiChronicleUri } from "@miadi/inquiry-weave/references"
import { beltsFromThreadsOf, crossingBeltsOf, deskBeltOf } from "@/app/chronicle/lib/belts"
import { deskCaller, deskErrorResponse, noStore } from "@/app/ncp/desk/lib/caller"
import { DeskError, crossingFile, readCrossing, resolveDeskEpisode } from "@/app/ncp/desk/lib/desk-store"

export const dynamic = "force-dynamic"

type Context = { params: Promise<{ episode: string }> }

export async function GET(request: Request, { params }: Context) {
  try {
    const { episode: ref } = await params
    const url = new URL(request.url)
    const caller = await deskCaller(request, url.searchParams.get("author"))
    if (!caller.read) throw new DeskError(403, "The desk takes a reader of the story studio.")
    const episode = resolveDeskEpisode(ref)
    const what = url.searchParams.get("for") ?? "own"

    if (what === "own") {
      const belt = deskBeltOf(readCrossing(episode, caller.key), caller.key, `${episode.address}/${crossingFile(caller.key)}`)
      if (!belt) throw new DeskError(404, "This desk has not carried its acts onto a belt yet.")
      return noStore({ belts: [belt], lit: null })
    }

    const uri = parseMiadiChronicleUri(what)
    const head = uri?.segments[0]
    if (!uri || !head) throw new DeskError(400, "for= takes own, a crossing address or a thread address.")
    const owner = resolveDeskEpisode(head)
    const rest = uri.segments.slice(1)
    if (rest[0] === "threads.yaml") {
      return noStore({ belts: beltsFromThreadsOf(owner.name), lit: uri.fragment ?? null })
    }
    if (rest[0] === "crossings" && rest[1]) {
      const prefix = `${owner.name}/crossings/${rest[1]}`
      return noStore({ belts: crossingBeltsOf(owner.name).filter((b) => b.key === prefix || b.key.startsWith(`${prefix}/`)), lit: null })
    }
    throw new DeskError(400, "for= takes own, a crossing address or a thread address.")
  } catch (error) {
    return deskErrorResponse(error)
  }
}
