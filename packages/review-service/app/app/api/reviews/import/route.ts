import { after } from "next/server"
import { announceReviewCreated } from "@/lib/review-events"
import { checkToken } from "@/lib/auth-token"
import { extractMarkdownTitle, isNonEmptyMarkdown, MANUAL_IMPORT_MODEL } from "@/lib/manual-import"
import { getOrigin, reviewPath } from "@/lib/public-url"
import { findReviewByVideoId, getLatestVersion, importMarkdownVersion } from "@/lib/reviews-store"
import { typedRefusal } from "@/lib/typed-review"
import { fetchVideoMeta, parseVideoId } from "@/lib/youtube"

export const runtime = "nodejs"

export async function POST(req: Request) {
  const authError = checkToken(req)
  if (authError) {
    return Response.json({ error: authError }, { status: 401 })
  }

  let body: unknown
  try {
    body = await req.json()
  } catch {
    return Response.json({ error: "Request body must be valid JSON." }, { status: 400 })
  }

  const { url, markdown } = (body ?? {}) as { url?: unknown; markdown?: unknown }
  if (typeof url !== "string" || !url.trim()) {
    return Response.json({ error: "Missing 'url' in request body." }, { status: 400 })
  }
  if (!isNonEmptyMarkdown(markdown)) {
    return Response.json(
      { error: "Missing non-empty 'markdown' in request body." },
      { status: 400 },
    )
  }

  const videoUrl = url.trim()
  const videoId = parseVideoId(videoUrl)
  if (!videoId) {
    return Response.json(
      { error: "Could not parse a YouTube video ID from 'url'." },
      { status: 400 },
    )
  }

  try {
    const existing = await findReviewByVideoId(videoId)
    const refusal = existing ? typedRefusal((await getLatestVersion(existing.id))?.data) : null
    if (refusal) return Response.json(refusal, { status: 409 })

    const metadata = await fetchVideoMeta(videoId)
    const title = extractMarkdownTitle(markdown) || metadata?.title || "Manual review"
    const { review, version } = await importMarkdownVersion({
      videoUrl,
      videoId,
      markdown,
      title,
    })
    const path = reviewPath(review.id)
    if (version.version === 1) {
      after(async () => { await announceReviewCreated(review, { by: "agent", kind: "agent" }) })
    }

    return Response.json(
      {
        id: review.id,
        review_url: path,
        url: `${getOrigin(req)}${path}`,
        version: version.version,
        model: MANUAL_IMPORT_MODEL,
        source: MANUAL_IMPORT_MODEL,
        title: version.title,
        created_at: version.created_at,
      },
      { status: 201 },
    )
  } catch (error) {
    const message = error instanceof Error ? error.message : "Manual review import failed."
    return Response.json({ error: message }, { status: 500 })
  }
}
