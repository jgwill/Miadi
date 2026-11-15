import { ensureReviewEventsSchema, serializeCreatedEventFields } from "@/lib/review-events"
import { transcriptMetadata } from "@/lib/transcript-metadata"
import { checkToken } from "@/lib/auth-token"
import { serializeWorkflowFields } from "@/lib/workflow"
import { getOrigin, reviewPath } from "@/lib/public-url"
import { getDiverReview, serializeDiverFields } from "@/lib/diver"
import {
  deleteReview,
  getVersions,
  getVersion,
} from "@/lib/reviews-store"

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
  await ensureReviewEventsSchema()
  const review = await getDiverReview(id)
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
      video_url: review.video_url,
      channel: review.channel,
      review_url: reviewPath(review.id),
      url: `${origin}${reviewPath(review.id)}`,
      ...serializeDiverFields(review),
      ...serializeCreatedEventFields(review),
      ...serializeWorkflowFields(review),
      has_transcript: !!review.transcript,
      ...transcriptMetadata(review),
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
    has_transcript: !!review.transcript,
    ...transcriptMetadata(review),
    transcript_source: review.transcript_source ?? null,
    transcript_updated_at: review.transcript_updated_at ?? null,
    transcript_url: `${origin}/api/reviews/${review.id}/transcript`,
    ...serializeDiverFields(review),
    ...serializeCreatedEventFields(review),
    ...serializeWorkflowFields(review),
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

// DELETE /api/reviews/:id -> permanently delete one review and all versions
export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const authError = checkToken(req)
  if (authError) return Response.json({ error: authError }, { status: 401 })

  const { id } = await params
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
    return Response.json({ error: "Invalid review id." }, { status: 400 })
  }

  const deleted = await deleteReview(id)
  if (!deleted) {
    return Response.json({ error: "Review not found." }, { status: 404 })
  }

  return Response.json({
    deleted: true,
    id: deleted.id,
    versions_deleted: deleted.versionsDeleted,
  })
}
