import { sql } from "./db"
import type { ReviewRow, ReviewVersionRow, ReviewData } from "./db"
import { parseVideoId, fetchVideoMeta } from "./youtube"
import { generateReview } from "./review"

export async function createReviewRow(videoUrl: string): Promise<ReviewRow> {
  const rows = (await sql`
    INSERT INTO reviews (video_url)
    VALUES (${videoUrl})
    RETURNING *
  `) as ReviewRow[]
  return rows[0]
}

export async function getReview(id: string): Promise<ReviewRow | null> {
  const rows = (await sql`SELECT * FROM reviews WHERE id = ${id}`) as ReviewRow[]
  return rows[0] ?? null
}

/**
 * Finds an existing review for a given YouTube video id, so posting the same
 * video twice returns the original instead of regenerating. Prefers the most
 * recently updated match.
 */
export async function findReviewByVideoId(videoId: string): Promise<ReviewRow | null> {
  if (!videoId) return null
  const rows = (await sql`
    SELECT * FROM reviews
    WHERE video_id = ${videoId}
    ORDER BY updated_at DESC
    LIMIT 1
  `) as ReviewRow[]
  return rows[0] ?? null
}

export async function getVersions(reviewId: string): Promise<ReviewVersionRow[]> {
  return (await sql`
    SELECT * FROM review_versions
    WHERE review_id = ${reviewId}
    ORDER BY version DESC
  `) as ReviewVersionRow[]
}

export async function getVersion(
  reviewId: string,
  version: number,
): Promise<ReviewVersionRow | null> {
  const rows = (await sql`
    SELECT * FROM review_versions
    WHERE review_id = ${reviewId} AND version = ${version}
  `) as ReviewVersionRow[]
  return rows[0] ?? null
}

export async function getLatestVersion(reviewId: string): Promise<ReviewVersionRow | null> {
  const rows = (await sql`
    SELECT * FROM review_versions
    WHERE review_id = ${reviewId}
    ORDER BY version DESC
    LIMIT 1
  `) as ReviewVersionRow[]
  return rows[0] ?? null
}

export async function listReviews(limit = 20, offset = 0) {
  return (await sql`
    SELECT r.id, r.video_url, r.video_id, r.title, r.channel,
           r.latest_version, r.created_at, r.updated_at
    FROM reviews r
    ORDER BY r.updated_at DESC
    LIMIT ${limit} OFFSET ${offset}
  `) as ReviewRow[]
}

/**
 * Runs the full pipeline for an existing review row and appends a new version:
 * Gemini watches the video (or analyzes a supplied transcript) -> structured
 * review -> persist -> bump review metadata.
 */
export async function generateAndStoreVersion(
  review: ReviewRow,
  transcript?: string,
): Promise<ReviewVersionRow> {
  const videoId = parseVideoId(review.video_url) ?? review.video_id ?? ""
  const meta = await fetchVideoMeta(videoId)

  const generated = await generateReview({
    videoUrl: review.video_url,
    videoId,
    transcript,
    title: meta?.title ?? undefined,
    channel: meta?.channel ?? undefined,
  })

  const nextVersion = review.latest_version + 1
  const data: ReviewData = generated.data
  const transcriptChars = transcript ? transcript.length : null

  // Resolved metadata: prefer oEmbed, then what the model identified.
  const resolvedTitle = meta?.title || data.videoTitle || null
  const resolvedChannel = meta?.channel || data.channel || null

  const inserted = (await sql`
    INSERT INTO review_versions
      (review_id, version, model, title, markdown, data, transcript_chars)
    VALUES
      (${review.id}, ${nextVersion}, ${generated.model}, ${data.title},
       ${generated.markdown}, ${JSON.stringify(data)}::jsonb, ${transcriptChars})
    RETURNING *
  `) as ReviewVersionRow[]

  await sql`
    UPDATE reviews
    SET latest_version = ${nextVersion},
        video_id = ${videoId},
        title = ${resolvedTitle},
        channel = ${resolvedChannel},
        updated_at = now()
    WHERE id = ${review.id}
  `

  return inserted[0]
}
