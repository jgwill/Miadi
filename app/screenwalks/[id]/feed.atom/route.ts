// GET /screenwalks/<id>/feed.atom?limit=<1..500>&type=<type or family.*, comma-separated>
//
// Iggy's Portal, the Atom feed of one walk (jgwill/Miadi#1244): its newest events, newest first, with the ids of the
// JSON stream (/api/screenwalks/registrations/<id>/events), and its record at the current revision as an entry of its
// own (<stamp>@r<revision>), so a corrected registration appears as a new entry. A walk the caller may not read
// answers 404. Sign-in required; no anonymous reader.
import { atomResponse, feedBase, feedErrorResponse, feedLinks, feedWalkOf, withChallenge } from "@/lib/screenwalk-feed"
import { portalAccess } from "@/lib/screenwalk-portal"
import { feedLimit, feedTypes, portalAtom } from "@/packages/episodic-memory-schema/src/screenwalk-feed"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

type Context = { params: Promise<{ id: string }> }

export async function GET(request: Request, { params }: Context) {
  const access = await portalAccess(request, (await params).id, { write: false })
  if (access.response) return withChallenge(access.response)
  try {
    const query = new URL(request.url).searchParams
    const base = feedBase(request)
    const walk = feedWalkOf(access.found)
    const stamp = access.found.record.screenwalk
    const links = feedLinks(base, stamp)
    const xml = portalAtom(
      { id: `miadi-screenwalk:${stamp}/feed`, title: `Screenwalk ${stamp}${walk.title ? ` — ${walk.title}` : ""}`, self: links.atom, page: links.page, events: links.events, now: new Date().toISOString() },
      [walk],
      { base, limit: feedLimit(query.get("limit"), 100, 500), types: feedTypes(query.get("type")) },
    )
    return atomResponse(xml)
  } catch (error) {
    return feedErrorResponse(error)
  }
}
