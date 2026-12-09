// GET /api/screenwalks/events?since=<cursor>&limit=<1..1000>&type=<type or family.*, comma-separated>
//
// Iggy's Portal, the machine event feed across walks (jgwill/Miadi#1244): every event of the walks the caller may
// read (registration created, amended, proposed, decided; testimony added; each follow-up and discovery event), oldest
// first, with the ids the Atom feed gives them. `cursor` in the answer is opaque: give it back as `since` to read what
// came after. `more` says a limit stopped the page. One walk: /api/screenwalks/registrations/<id>/events.
// Atom: /screenwalks/feed.atom. Sign-in required; no anonymous reader.
import { identityOf } from "@/lib/identity"
import { FEED_ACCESS, feedBase, feedErrorResponse, feedLinks, feedUnauthorized, feedWalkOf, nextLink } from "@/lib/screenwalk-feed"
import { portalJson, readableRegistrations } from "@/lib/screenwalk-portal"
import { feedLimit, feedTypes, portalFeed } from "@/packages/episodic-memory-schema/src/screenwalk-feed"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

export async function GET(request: Request) {
  const identity = await identityOf(request).catch(() => null)
  if (!identity) return feedUnauthorized()
  try {
    const query = new URL(request.url).searchParams
    const options = { since: query.get("since"), limit: feedLimit(query.get("limit")), types: feedTypes(query.get("type")) }
    const walks = (await readableRegistrations(identity)).map(feedWalkOf)
    const feed = portalFeed(walks, options)
    const links = feedLinks(feedBase(request))
    return portalJson({ ...feed, links: { ...links, next: nextLink(links.events, request, feed.cursor) }, access: FEED_ACCESS })
  } catch (error) {
    return feedErrorResponse(error)
  }
}
