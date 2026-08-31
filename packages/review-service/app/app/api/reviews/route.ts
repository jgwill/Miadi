import { checkToken } from "@/lib/auth-token"
import { getOrigin, reviewPath } from "@/lib/public-url"
import { parseVideoId } from "@/lib/youtube"
import {
  createReviewRow,
  deleteReview,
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
    if (existing) {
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

    const review = await createReviewRow(url)

    // Generate the first version. If this fails (e.g. the model is overloaded),
    // the review row would otherwise be left with no version content — an
    // orphan that shows as "Untitled review / v0" and 404s when opened. Roll
    // that row back so a failed generation never persists a broken review.
    let version
    try {
      version = await generateAndStoreVersion(review, transcript)
    } catch (genErr) {
      await deleteReview(review.id).catch((cleanupErr) => {
        console.log(
          "[v0] failed to roll back empty review:",
          (cleanupErr as Error).message,
        )
      })
      throw genErr
    }

    const path = reviewPath(review.id)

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
