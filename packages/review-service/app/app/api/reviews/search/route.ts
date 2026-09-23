import { checkToken } from "@/lib/auth-token"
import { getOrigin, reviewPath } from "@/lib/public-url"
import { getReviewSearchProvider } from "@/lib/review-search"

export const runtime = "nodejs"

function unauthorized(message: string) {
  return Response.json({ error: message }, { status: 401 })
}

/**
 * GET /api/reviews/search?q=<keyword|uuid>&limit=<n>
 *
 * Agent-facing search. Authenticated with MIADI_REVIEW_TOKEN, exactly like the
 * other /api/reviews endpoints (Authorization: Bearer <token> or x-miadi-token).
 *
 * Accepts a keyword or a partial/full review UUID. Backed by the shared
 * `review-search` layer, so this endpoint automatically inherits phase-2
 * semantic search once an Upstash provider is registered there — no change to
 * this route or its contract. Each hit carries `score` and `matched_on`
 * (currently "id" | "keyword"; "semantic" arrives in phase 2) so callers can
 * rank and explain results, plus an optional `snippet`.
 */
export async function GET(req: Request) {
  const authError = checkToken(req)
  if (authError) return unauthorized(authError)

  const { searchParams } = new URL(req.url)
  const q = (searchParams.get("q") ?? searchParams.get("query") ?? "").trim()
  const limit = Math.min(Number(searchParams.get("limit")) || 20, 100)

  if (!q) {
    return Response.json(
      { error: "Missing 'q' query parameter." },
      { status: 400 },
    )
  }

  const origin = getOrigin(req)
  const provider = getReviewSearchProvider()

  try {
    const hits = await provider.search(q, { limit })

    return Response.json({
      query: q,
      provider: provider.id,
      count: hits.length,
      results: hits.map((hit) => ({
        id: hit.id,
        title: hit.title,
        video_id: hit.video_id,
        video_url: hit.video_url,
        channel: hit.channel,
        latest_version: hit.latest_version,
        review_url: reviewPath(hit.id),
        url: `${origin}${reviewPath(hit.id)}`,
        created_at: hit.created_at,
        updated_at: hit.updated_at,
        score: hit.score,
        matched_on: hit.matchedOn,
        snippet: hit.snippet ?? null,
      })),
    })
  } catch (err) {
    console.log("[v0] review search failed:", (err as Error).message)
    return Response.json(
      { error: (err as Error).message || "Search failed." },
      { status: 500 },
    )
  }
}
