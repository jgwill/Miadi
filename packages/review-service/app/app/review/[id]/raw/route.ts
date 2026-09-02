import { resolvePublicReview, buildReviewJson } from "@/lib/public-review"

export const dynamic = "force-dynamic"

/**
 * Agent/API-friendly endpoint for a single review.
 * - Default: raw Markdown served as text/plain — some fetch interfaces reject
 *   the text/markdown content type, and text/plain is universally accepted
 *   while still delivering the exact Markdown text.
 * - ?format=md (or ?format=markdown): same body, but text/markdown for clients
 *   that specifically want that content type.
 * - ?format=json: the same review as JSON.
 * Supports ?v=<n> to select a specific version.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params
  const url = new URL(request.url)
  const format = url.searchParams.get("format")
  const v = url.searchParams.get("v")

  const resolved = await resolvePublicReview(id, v)
  if (!resolved) {
    return new Response("Review not found.", {
      status: 404,
      headers: { "Cache-Control": "no-store" },
    })
  }

  if (format === "json") {
    return Response.json(buildReviewJson(resolved), {
      headers: { "Cache-Control": "no-store" },
    })
  }

  const asMarkdownType = format === "md" || format === "markdown"
  return new Response(resolved.current.markdown, {
    headers: {
      "Content-Type": asMarkdownType
        ? "text/markdown; charset=utf-8"
        : "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
    },
  })
}
