// GET /api/ncp/desk/<episode>/sources[?q=<words>][&author=<key>]
//
// The scholarly references the foundations packets' source ledgers hold
// (@miadi/foundations), each with the doi: or isbn: a card cites and the
// ledger's own verified mark. At most 60 per answer, matched on title,
// authors, foundation and what the source supports. Ref: jgwill/Miadi#780 (Episode 560 PT4).
import { deskCaller, deskErrorResponse, noStore } from "@/app/ncp/desk/lib/caller"
import { DeskError, resolveDeskEpisode } from "@/app/ncp/desk/lib/desk-store"
import { foundationSources } from "@/app/ncp/desk/lib/works"

export const dynamic = "force-dynamic"

type Context = { params: Promise<{ episode: string }> }

export async function GET(request: Request, { params }: Context) {
  try {
    const url = new URL(request.url)
    const caller = await deskCaller(request, url.searchParams.get("author"))
    if (!caller.read) throw new DeskError(403, "The desk takes a reader of the story studio.")
    resolveDeskEpisode((await params).episode)
    const all = foundationSources()
    const words = (url.searchParams.get("q") ?? "").toLowerCase().split(/\s+/).filter(Boolean)
    const matched = words.length
      ? all.filter((s) => {
          const hay = `${s.title} ${s.authors} ${s.foundation} ${s.supports ?? ""} ${s.year ?? ""}`.toLowerCase()
          return words.every((w) => hay.includes(w))
        })
      : all
    // Citable ones first: a source with an identifier a card can cite.
    const ordered = [...matched].sort((a, b) => Number(!!b.address) - Number(!!a.address))
    return noStore({ total: all.length, citable: all.filter((s) => s.address).length, matched: matched.length, sources: ordered.slice(0, 60) })
  } catch (error) {
    return deskErrorResponse(error)
  }
}
