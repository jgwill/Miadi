// GET /api/ncp/desk/<episode>/works?address=doi:…|isbn:…[&lang=fr|en][&by=<expected author>][&author=<key>]
//
// A cited work checked against its registry (doi.org, Open Library) and its
// reference in APA style; read only, nothing is kept at the desk. A work the
// registry does not know answers found: false. Ref: jgwill/Miadi#780 (Episode 560 PT4).
import { deskCaller, deskErrorResponse, noStore } from "@/app/ncp/desk/lib/caller"
import { DeskError, resolveDeskEpisode } from "@/app/ncp/desk/lib/desk-store"
import { resolveWork } from "@/app/ncp/desk/lib/works"

export const dynamic = "force-dynamic"

type Context = { params: Promise<{ episode: string }> }

export async function GET(request: Request, { params }: Context) {
  try {
    const url = new URL(request.url)
    const caller = await deskCaller(request, url.searchParams.get("author"))
    if (!caller.read) throw new DeskError(403, "The desk takes a reader of the story studio.")
    resolveDeskEpisode((await params).episode)
    const address = url.searchParams.get("address") ?? ""
    const work = await resolveWork(address, url.searchParams.get("lang") === "en" ? "en" : "fr", url.searchParams.get("by")?.slice(0, 200) || null)
    if (!work) throw new DeskError(400, "Name a work by doi: or isbn:.")
    return noStore(work)
  } catch (error) {
    return deskErrorResponse(error)
  }
}
