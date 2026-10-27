import { resolvePublicReview, buildReviewJson } from "@/lib/public-review"
import { ensureDiverSchema } from "@/lib/diver"

export const dynamic = "force-dynamic"

/**
 * JSON representation of a single review. Supports ?v=<n> to select a version.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params
  const url = new URL(request.url)
  const v = url.searchParams.get("v")

  await ensureDiverSchema()
  const resolved = await resolvePublicReview(id, v)
  if (!resolved) {
    return new Response("Review not found.", {
      status: 404,
      headers: { "Cache-Control": "no-store" },
    })
  }

  const { transcript, ...withoutTranscript } = buildReviewJson(resolved)
  return Response.json(url.searchParams.get("transcript") === "0" ? withoutTranscript : { ...withoutTranscript, transcript }, {
    headers: { "Cache-Control": "no-store" },
  })
}
