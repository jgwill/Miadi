// GET /screenwalks/feed.atom?limit=<1..500>&type=<type or family.*, comma-separated>
//
// Iggy's Portal, the Atom feed across walks (jgwill/Miadi#1244): the newest events of the walks the caller may read,
// newest first, each with the id the JSON stream gives it (/api/screenwalks/events), and each walk's record at its
// current revision as an entry of its own. Sign-in required (a token as Authorization: Bearer, or the sign-in cookie);
// no anonymous reader.
import { identityOf } from "@/lib/identity"
import { atomResponse, feedBase, feedErrorResponse, feedLinks, feedUnauthorized, feedWalkOf } from "@/lib/screenwalk-feed"
import { readableRegistrations } from "@/lib/screenwalk-portal"
import { feedLimit, feedTypes, portalAtom } from "@/packages/episodic-memory-schema/src/screenwalk-feed"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

export async function GET(request: Request) {
  const identity = await identityOf(request).catch(() => null)
  if (!identity) return feedUnauthorized()
  try {
    const query = new URL(request.url).searchParams
    const base = feedBase(request)
    const links = feedLinks(base)
    const walks = (await readableRegistrations(identity)).map(feedWalkOf)
    const xml = portalAtom(
      { id: "miadi-screenwalk:feed", title: "Screenwalk registrations — Iggy's Portal", self: links.atom, page: links.page, events: links.events, now: new Date().toISOString() },
      walks,
      { base, limit: feedLimit(query.get("limit"), 100, 500), types: feedTypes(query.get("type")) },
    )
    return atomResponse(xml)
  } catch (error) {
    return feedErrorResponse(error)
  }
}
