import { checkToken } from "@/lib/auth-token"
import { getOrigin, reviewPath } from "@/lib/public-url"
import { getReview, getVersions, getVersion } from "@/lib/reviews-store"

export const runtime = "nodejs"

// GET /api/reviews/:id            -> review + all versions
// GET /api/reviews/:id?version=2  -> review + that single version
export async function GET(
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

  const { searchParams } = new URL(req.url)
  const origin = getOrigin(req)
  const versionParam = searchParams.get("version")

  if (versionParam) {
    const v = await getVersion(id, Number(versionParam))
    if (!v) return Response.json({ error: "Version not found." }, { status: 404 })
    return Response.json({
      id: review.id,
      title: review.title,
      video_id: review.video_id,
      channel: review.channel,
      review_url: reviewPath(review.id),
      url: `${origin}${reviewPath(review.id)}`,
      version: {
        version: v.version,
        model: v.model,
        title: v.title,
        data: v.data,
        markdown: v.markdown,
        created_at: v.created_at,
      },
    })
  }

  const versions = await getVersions(id)
  return Response.json({
    id: review.id,
    title: review.title,
    video_id: review.video_id,
    video_url: review.video_url,
    channel: review.channel,
    latest_version: review.latest_version,
    review_url: reviewPath(review.id),
    url: `${origin}${reviewPath(review.id)}`,
    created_at: review.created_at,
    updated_at: review.updated_at,
    versions: versions.map((v) => ({
      version: v.version,
      model: v.model,
      title: v.title,
      data: v.data,
      markdown: v.markdown,
      transcript_chars: v.transcript_chars,
      created_at: v.created_at,
    })),
  })
}
