import { after } from "next/server"
import { announceReviewCreated } from "@/lib/review-events"
import { parseReviewSource, type ReviewSource } from "@/lib/review-source"
import { checkToken } from "@/lib/auth-token"
import { getOrigin, reviewPath } from "@/lib/public-url"
import { getLatestVersion, getReview, generateAndStoreVersion } from "@/lib/reviews-store"
import { typedRefusal } from "@/lib/typed-review"

export const runtime = "nodejs"
export const maxDuration = 300

// POST /api/reviews/:id/versions
// Re-runs the pipeline for an existing review and appends a new version,
// keeping prior versions intact.
export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const authError = checkToken(req)
  if (authError) return Response.json({ error: authError }, { status: 401 })

  const { id } = await params
  const review = await getReview(id)
  if (!review) {
    return Response.json({ error: "Review not found." }, { status: 404 })
  }
  const refusal = typedRefusal((await getLatestVersion(id))?.data)
  if (refusal) return Response.json(refusal, { status: 409 })

  let transcript: string | undefined
  let source: ReviewSource | undefined
  try {
    const body = (await req.json()) as { transcript?: string; source?: unknown }
    source = parseReviewSource(body?.source)
    transcript = body?.transcript?.trim() || undefined
  } catch {
    // No body is fine — regenerate straight from the video.
  }

  try {
    const version = await generateAndStoreVersion(review, transcript, source)
    const origin = getOrigin(req)
    const path = reviewPath(review.id)
    if (review.latest_version === 0 && version.version === 1) {
      after(async () => {
        await announceReviewCreated({ ...review, title: version.title ?? review.title }, { by: "agent", kind: "agent" })
      })
    }
    return Response.json(
      {
        id: review.id,
        review_url: path,
        url: `${origin}${path}`,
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
    console.log("[v0] new version generation failed:", (err as Error).message)
    return Response.json(
      { error: (err as Error).message || "Failed to generate new version." },
      { status: 502 },
    )
  }
}
