import { after } from "next/server"
import { announceReviewCreated } from "@/lib/review-events"
import { parseReviewSource } from "@/lib/review-source"
import { checkToken } from "@/lib/auth-token"
import { getOrigin, reviewPath } from "@/lib/public-url"
import { parseVideoId, shortUrl } from "@/lib/youtube"
import {
  createStubReview,
  findReviewByVideoId,
  generateAndStoreVersion,
  getLatestVersion,
  listReviews,
} from "@/lib/reviews-store"

export const runtime = "nodejs"
export const maxDuration = 300

function unauthorized(message: string) {
  return Response.json({ error: message }, { status: 401 })
}

// POST /api/reviews  { "url": "https://youtu.be/..." }
// Creates a review, extracts + analyzes the transcript, stores version 1,
// and returns the structured review plus a full human URL.
export async function POST(req: Request) {
  const authError = checkToken(req)
  if (authError) return unauthorized(authError)

  let body: unknown
  try {
    body = await req.json()
  } catch {
    return Response.json({ error: "Body must be JSON." }, { status: 400 })
  }

  const url = (body as { url?: string })?.url?.trim()
  const transcript = (body as { transcript?: string })?.transcript?.trim() || undefined
  if (!url) {
    return Response.json({ error: "Missing 'url' in request body." }, { status: 400 })
  }
  const videoId = parseVideoId(url)
  if (!videoId) {
    return Response.json(
      { error: "Could not parse a YouTube video ID from 'url'." },
      { status: 400 },
    )
  }

  const origin = getOrigin(req)

  try {
    // Idempotent by video: if this video was already reviewed, return the
    // existing review immediately instead of spending another generation.
    const existing = await findReviewByVideoId(videoId)
    if (existing && existing.latest_version > 0) {
      const latest = await getLatestVersion(existing.id)
      const path = reviewPath(existing.id)
      return Response.json(
        {
          id: existing.id,
          review_url: path,
          url: `${origin}${path}`,
          reused: true,
          version: latest?.version ?? existing.latest_version,
          model: latest?.model ?? null,
          title:
            latest?.title ??
            latest?.data?.title ??
            existing.title ??
            "Untitled review",
          data: latest?.data ?? null,
          markdown: latest?.markdown ?? null,
          created_at: latest?.created_at ?? existing.created_at,
        },
        { status: 200 },
      )
    }

    // Step 1: store URL + title/channel (or reuse a pending stub from an
    // earlier failed/timed-out attempt). Step 2: Gemini fills it in.
    const review = existing ?? (await createStubReview(shortUrl(videoId), videoId))
    const path = reviewPath(review.id)

    let version
    try {
      version = await generateAndStoreVersion(review, transcript, parseReviewSource((body as { source?: unknown })?.source))
    } catch (genErr) {
      // Keep the stub: an agent can complete it via POST /api/reviews/:id/versions.
      console.log("[v0] review generation failed:", (genErr as Error).message)
      return Response.json(
        {
          error: (genErr as Error).message || "Failed to generate review.",
          pending: true,
          id: review.id,
          review_url: path,
          url: `${origin}${path}`,
          title: review.title,
          video_url: review.video_url,
          versions_endpoint: `${origin}/api/reviews/${review.id}/versions`,
        },
        { status: 502 },
      )
    }

    after(async () => {
      await announceReviewCreated({ ...review, title: version.title ?? review.title }, { by: "agent", kind: "agent" })
    })
    return Response.json(
      {
        id: review.id,
        review_url: path,
        url: `${origin}${path}`,
        reused: false,
        version: version.version,
        model: version.model,
        title: version.title,
        data: version.data,
        markdown: version.markdown,
        created_at: version.created_at,
      },
      { status: 201 },
    )
  } catch (err) {
    console.log("[v0] review generation failed:", (err as Error).message)
    return Response.json(
      { error: (err as Error).message || "Failed to generate review." },
      { status: 502 },
    )
  }
}

// GET /api/reviews  -> lightweight list so an agent knows what already exists.
export async function GET(req: Request) {
  const authError = checkToken(req)
  if (authError) return unauthorized(authError)

  const { searchParams } = new URL(req.url)
  const limit = Math.min(Number(searchParams.get("limit")) || 20, 100)
  const offset = Number(searchParams.get("offset")) || 0
  const origin = getOrigin(req)

  const rows = await listReviews(limit, offset)
  return Response.json({
    count: rows.length,
    reviews: rows.map((r) => ({
      id: r.id,
      title: r.title,
      video_id: r.video_id,
      video_url: r.video_url,
      channel: r.channel,
      latest_version: r.latest_version,
      review_url: reviewPath(r.id),
      url: `${origin}${reviewPath(r.id)}`,
      created_at: r.created_at,
      updated_at: r.updated_at,
    })),
  })
}
