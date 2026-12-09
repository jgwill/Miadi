// GET /api/screenwalks/registrations/<id>/events?since=<cursor>&limit=<1..1000>&type=<type or family.*, comma-separated>
//
// Iggy's Portal, the machine event feed of one walk (jgwill/Miadi#1244): the same events and ids as the feed across
// walks, for this walk only. A walk the caller may not read answers 404, as the registry does. Atom:
// /screenwalks/<id>/feed.atom. Sign-in required; no anonymous reader.
import { FEED_ACCESS, feedBase, feedErrorResponse, feedLinks, feedWalkOf, nextLink, withChallenge } from "@/lib/screenwalk-feed"
import { portalAccess, portalJson } from "@/lib/screenwalk-portal"
import { feedLimit, feedTypes, portalFeed } from "@/packages/episodic-memory-schema/src/screenwalk-feed"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

type Context = { params: Promise<{ id: string }> }

export async function GET(request: Request, { params }: Context) {
  const access = await portalAccess(request, (await params).id, { write: false })
  if (access.response) return withChallenge(access.response)
  try {
    const query = new URL(request.url).searchParams
    const options = { since: query.get("since"), limit: feedLimit(query.get("limit")), types: feedTypes(query.get("type")) }
    const feed = portalFeed([feedWalkOf(access.found)], options)
    const links = feedLinks(feedBase(request), access.found.record.screenwalk)
    return portalJson({ ...feed, links: { ...links, next: nextLink(links.events, request, feed.cursor) }, access: FEED_ACCESS })
  } catch (error) {
    return feedErrorResponse(error)
  }
}
