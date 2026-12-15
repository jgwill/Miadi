import { getReview, getVersions } from "@/lib/reviews-store"
import type { ReviewRow, ReviewVersionRow } from "@/lib/db"
import { parseTranscript, transcriptLabels } from "@/lib/transcript-parser"
import { mayReadReview } from "@/lib/review-visibility"
import { typedInfo } from "@/lib/typed-review"

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

export type ResolvedPublicReview = {
  review: ReviewRow
  versions: ReviewVersionRow[]
  current: ReviewVersionRow
}

/**
 * Shared loader for the public review surfaces (HTML page, /raw, /json).
 * Validates the id, loads the review and its versions, and selects the
 * requested version (falling back to the latest). Returns null when the
 * review does not exist or has no version content.
 */
export async function resolvePublicReview(
  id: string,
  requestedVersion?: string | number | null,
): Promise<ResolvedPublicReview | null> {
  if (!UUID_RE.test(id)) return null

  const review = await getReview(id)
  if (!review) return null

  const versions = await getVersions(id)
  if (versions.length === 0) return null

  // Visibility belongs to the latest version, even when a caller asks for an
  // earlier version URL. Never let version selection bypass a private review.
  if (!(await mayReadReview(versions[0].data))) return null

  const requested = Number(requestedVersion)
  const current =
    versions.find((ver) => ver.version === requested) ?? versions[0]

  return { review, versions, current }
}

/**
 * Canonical JSON representation of a review for agents and API consumers.
 */
export function buildReviewJson({ review, versions, current }: ResolvedPublicReview) {
  const typed = typedInfo(versions[0]?.data)
  return {
    type: typed?.type ?? null,
    subject: typed?.subject ?? null,
    subject_revision: typed?.subject_revision ?? null,
    visibility: typed?.visibility ?? null,
    template: typed?.template ?? null,
    edit_url: typed?.edit_url ?? null,
    id: review.id,
    title: current.title ?? review.title ?? "Untitled review",
    video_id: review.video_id,
    video_url: review.video_url,
    channel: review.channel,
    created_at: review.created_at,
    updated_at: review.updated_at,
    latest_version: review.latest_version,
    kind: review.kind ?? null,
    kind_suggestion: review.kind_suggestion ? { kind: review.kind_suggestion, confidence: review.kind_suggestion_confidence ?? null, by: review.kind_suggestion_by ?? null, at: review.kind_suggestion_at ?? null } : null,
    workflow: review.workflow_status || review.workflow_version != null ? { kind: review.workflow_kind ?? null, version: review.workflow_version ?? null, at: review.workflow_requested_at ?? review.workflow_at ?? null, by: review.workflow_requested_by ?? null, status: review.workflow_status ?? null } : null,
    transcript: review.transcript ? {
      source: review.transcript_source ?? null,
      updated_at: review.transcript_updated_at ?? null,
      speakers: transcriptLabels(review.transcript).map((label) => ({ label, ...(Object.hasOwn(review.transcript_speakers ?? {}, label) ? review.transcript_speakers![label] : { name: null, by: null, at: null }) })),
      turns: parseTranscript(review.transcript, review.transcript_speakers ?? {}),
    } : null,
    diver_ready: review.diver_ready_version == null
      ? null
      : {
          version: review.diver_ready_version,
          at: review.diver_ready_at ?? null,
          by: review.diver_ready_by ?? null,
        },
    version: {
      version: current.version,
      model: current.model,
      created_at: current.created_at,
      markdown: current.markdown,
      data: current.data,
    },
    versions: versions.map((ver) => ({
      version: ver.version,
      model: ver.model,
      created_at: ver.created_at,
    })),
  }
}
