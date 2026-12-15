import { transcriptMetadata } from "@/lib/transcript-metadata"
import { getLatestVersion, getReview } from "@/lib/reviews-store"
import { mayReadReview } from "@/lib/review-visibility"

export const dynamic = "force-dynamic"

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/**
 * Public raw transcript for a review, served as text/plain so browsers and
 * agents can view or pull it directly. Like the review page, it is reachable
 * only by the full review UUID. ?format=json returns it with metadata.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params
  const headers = { "Cache-Control": "no-store" }

  if (!UUID_RE.test(id)) {
    return new Response("Review not found.", { status: 404, headers })
  }

  const review = await getReview(id)
  if (!review) {
    return new Response("Review not found.", { status: 404, headers })
  }
  const latest = await getLatestVersion(id)
  if (!(await mayReadReview(latest?.data))) {
    return new Response("Review not found.", { status: 404, headers })
  }

  if (!review.transcript) {
    return new Response("This review has no transcript yet.", {
      status: 404,
      headers: { ...headers, "Content-Type": "text/plain; charset=utf-8" },
    })
  }

  const format = new URL(request.url).searchParams.get("format")
  if (format === "json") {
    return Response.json(
      {
        id: review.id,
        title: review.title,
        video_url: review.video_url,
        transcript: review.transcript,
        ...transcriptMetadata(review),
        transcript_source: review.transcript_source ?? null,
        transcript_updated_at: review.transcript_updated_at ?? null,
      },
      { headers },
    )
  }

  return new Response(review.transcript, {
    headers: { ...headers, "Content-Type": "text/plain; charset=utf-8" },
  })
}
