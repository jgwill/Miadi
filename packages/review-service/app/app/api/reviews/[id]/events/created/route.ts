import { checkToken } from "@/lib/auth-token"
import { getReview } from "@/lib/reviews-store"
import { announceReviewCreated, parseCreatedEventBy } from "@/lib/review-events"

export const runtime = "nodejs"
export const maxDuration = 30

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const authError = checkToken(req)
  if (authError) return Response.json({ error: authError }, { status: 401 })
  const { id } = await params
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
    return Response.json({ error: "Invalid review id." }, { status: 400 })
  }
  let body: unknown = {}
  try {
    const text = await req.text()
    if (text.trim()) body = JSON.parse(text)
  } catch {
    return Response.json({ error: "Body must be JSON." }, { status: 400 })
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return Response.json({ error: "Body must be a JSON object." }, { status: 400 })
  }
  const by = parseCreatedEventBy((body as { by?: unknown }).by)
  if (!by) return Response.json({ error: "Invalid created-by name." }, { status: 400 })
  const review = await getReview(id)
  if (!review) return Response.json({ error: "Review not found." }, { status: 404 })
  const result = await announceReviewCreated(review, { by, kind: "agent" })
  return Response.json(result)
}
