/**
 * Iggy's Portal, its event feed, server side (jgwill/Miadi#1244, parent jgwill/Miadi#1239): the walks an identity may
 * read, each with its record and its two logs, handed to the pure feed
 * (`packages/episodic-memory-schema/src/screenwalk-feed.ts`), and what the four doors answer.
 *
 * Reading takes sign-in: a Miadi token as `Authorization: Bearer`, or the sign-in cookie. There is no anonymous reader.
 * Rights are the portal's read rights (`readableRegistrations`, `portalAccess`): a steward, a reviewer, a facilitator
 * of a circle of the walk's episode, or the person who registered the walk. Who may listen by default and whether the
 * Portal publishes by itself are Guillaume's to decide (jgwill/Miadi#1239), held here, not ruled.
 *
 * Server only.
 */

import { NextResponse } from "next/server"
import { portalErrorResponse, portalFile, readLog } from "@/lib/screenwalk-portal"
import type { FoundRegistration } from "@/lib/screenwalk-registry"
import { FeedError, type FeedLogEvent, type FeedRegistration, type FeedWalk } from "@/packages/episodic-memory-schema/src/screenwalk-feed"
import { SCREENWALK_DISCOVERY_FILE, SCREENWALK_FOLLOWUP_FILE } from "@/packages/episodic-memory-schema/src/screenwalk-portal"
import { approvedNames } from "@/packages/episodic-memory-schema/src/screenwalk-registration"

const NO_STORE = { "cache-control": "no-store" }

/** Who reads the feed, and what is held about it. */
export const FEED_ACCESS = {
  reader: "signed in: a Miadi token as Authorization: Bearer <token>, or the sign-in cookie",
  rights: "the portal's read rights: a steward, a reviewer, a facilitator of a circle of the walk's episode, or the person who registered the walk",
  anonymous: false,
  held: {
    what: "who may listen by default, and whether the Portal publishes by itself",
    lifted_by: "Guillaume",
    recorded_in: "jgwill/Miadi#1239",
  },
} as const

/** One walk as the feed reads it: its record, its names as they stand, its follow-up and discovery logs. */
export function feedWalkOf(found: FoundRegistration): FeedWalk {
  const r = found.record
  const title = approvedNames(r)?.title ?? r.rounds[r.rounds.length - 1]?.proposal.title
  return {
    registration: r as unknown as FeedRegistration,
    ...(title ? { title } : {}),
    ...(found.episodeNumber !== undefined ? { episode_number: found.episodeNumber } : {}),
    followups: readLog<FeedLogEvent>(portalFile(found, SCREENWALK_FOLLOWUP_FILE)),
    discoveries: readLog<FeedLogEvent>(portalFile(found, SCREENWALK_DISCOVERY_FILE)),
  }
}

/** The origin links are written from: the public front when one is named, else the host the request came through. */
export function feedBase(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-host")
  return (process.env.MIADI_PUBLIC_URL || (forwarded ? `https://${forwarded}` : new URL(request.url).origin)).replace(/\/$/, "")
}

/** Where the feed of all walks, or of one walk, is read. */
export function feedLinks(base: string, stamp?: string) {
  if (!stamp) return { atom: `${base}/screenwalks/feed.atom`, events: `${base}/api/screenwalks/events`, page: `${base}/screenwalks` }
  const enc = encodeURIComponent(stamp)
  return { atom: `${base}/screenwalks/${enc}/feed.atom`, events: `${base}/api/screenwalks/registrations/${enc}/events`, page: `${base}/screenwalks/${enc}` }
}

/** The link to the next read: the same query, with the cursor this answer gave. */
export function nextLink(eventsUrl: string, request: Request, cursor: string): string {
  const query = new URL(request.url).searchParams
  query.set("since", cursor)
  return `${eventsUrl}?${query.toString()}`
}

/** A 401 says how to sign in; a reader of the feed is never anonymous. */
export function withChallenge(response: Response): Response {
  if (response.status === 401) response.headers.set("www-authenticate", 'Bearer realm="miadi"')
  return response
}

export function feedUnauthorized(): Response {
  return withChallenge(NextResponse.json({ error: "unauthorized", message: "Sign in first, or send a Miadi token as Authorization: Bearer <token>." }, { status: 401, headers: NO_STORE }))
}

/** A cursor, limit or type the feed cannot read is a 400; any other refusal is the portal's. */
export function feedErrorResponse(error: unknown) {
  if (error instanceof FeedError) return NextResponse.json({ error: "bad_request", message: error.message }, { status: 400, headers: NO_STORE })
  return portalErrorResponse(error)
}

export function atomResponse(xml: string): Response {
  return new Response(xml, { headers: { "content-type": "application/atom+xml; charset=utf-8", ...NO_STORE } })
}
