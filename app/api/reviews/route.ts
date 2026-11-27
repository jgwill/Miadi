/**
 *   GET /api/reviews?q=&kind=&transcript=&diver=ready|not_ready&waits=1
 *
 * Every review the review service holds, newest first, each with its latest version, its transcript's state, the
 * episodes that hold it and the connector requests on it that wait for a decision. `q` is searched through the
 * review service's own search. Needs a signed-in person with the read tier: 401 for a visitor, 403 below the tier.
 * jgwill/Miadi#961.
 */

import { NextResponse } from "next/server"
import { listFactoryReviews } from "@/lib/factory-reviews"
import { NO_STORE, reviewReader } from "@/lib/factory-reviews-access"
import { filterReviews, filtersFrom } from "@/lib/factory-reviews-view"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"
export const maxDuration = 60

const MAX_QUERY = 300

export async function GET(request: Request) {
  const reader = await reviewReader(request)
  if (reader instanceof Response) return reader
  const params = new URL(request.url).searchParams
  const query = (params.get("q") ?? "").trim()
  if (query.length > MAX_QUERY) {
    return NextResponse.json({ error: "invalid_query", message: `q holds at most ${MAX_QUERY} characters.` }, { status: 400, headers: NO_STORE })
  }
  try {
    const listing = await listFactoryReviews(reader.viewer, { query, visible: await reader.visible() })
    return NextResponse.json({ ...listing, rows: filterReviews(listing.rows, filtersFrom(params)) }, { headers: NO_STORE })
  } catch (error) {
    return NextResponse.json({ error: "review_service", message: error instanceof Error ? error.message : String(error) }, { status: 502, headers: NO_STORE })
  }
}
