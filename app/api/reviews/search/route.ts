/**
 *   GET /api/reviews/search?q=<title words | review id | review address>
 *
 * Reviews on their own, for the Search Center (jgwill/Miadi#1032): each result
 * is a review, its page on the review service, and every episode the reader
 * may see that holds it. A review no episode holds is found too. An id is read
 * from the review's public page for any reader; words are searched in what the
 * reader's episodes hold and, for a person who is signed in, in the review
 * service's own search (lib/review-search.ts). `service` says which was asked.
 */

import { NextResponse } from "next/server"
import { getVisibleManifestFor, requestIsSignedIn } from "@/lib/chronicle-audience"
import { searchReviews } from "@/lib/review-search"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

const MAX_QUERY = 300

export async function GET(request: Request) {
  const query = (new URL(request.url).searchParams.get("q") ?? "").trim()
  if (!query || query.length > MAX_QUERY) {
    return NextResponse.json({ error: "invalid_query", message: `Give q: a review's title words or its id, at most ${MAX_QUERY} characters` }, { status: 400 })
  }
  const signedIn = await requestIsSignedIn(request)
  let visible: Set<string>
  try {
    visible = new Set((await getVisibleManifestFor(request)).episodes.map((e) => e.name))
  } catch {
    // The audience is unknown: no episode is named, as the resolve door answers.
    visible = new Set()
  }
  const { reviews, service } = await searchReviews(query, { visible, signedIn })
  return NextResponse.json({ query, service, count: reviews.length, reviews }, { headers: { "cache-control": "no-store" } })
}
