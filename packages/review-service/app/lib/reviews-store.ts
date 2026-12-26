import { sql } from "./db"
import type { ReviewRow, ReviewVersionRow, ReviewData } from "./db"
import { parseVideoId, fetchVideoMeta } from "./youtube"
import { generateReview, type ReviewSource } from "./review"
import { MANUAL_IMPORT_MODEL } from "./manual-import"

export async function createReviewRow(videoUrl: string): Promise<ReviewRow> {
  const rows = (await sql`
    INSERT INTO reviews (video_url)
    VALUES (${videoUrl})
    RETURNING *
  `) as ReviewRow[]
  return rows[0]
}

/**
 * Step 1 of the create chain: persist the video URL plus whatever cheap
 * metadata oEmbed returns (title, channel) BEFORE the slow Gemini step. If
 * generation later fails or the function is killed at its time limit, this
 * row survives as a "pending" review that agents can fill in later.
 */
export async function createStubReview(
  videoUrl: string,
  videoId: string,
): Promise<ReviewRow> {
  const meta = await fetchVideoMeta(videoId).catch(() => null)
  const rows = (await sql`
    INSERT INTO reviews (video_url, video_id, title, channel)
    VALUES (${videoUrl}, ${videoId}, ${meta?.title ?? null}, ${meta?.channel ?? null})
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

export type ReviewSort = "recent" | "created_desc" | "created_asc"
export type ReviewListCategory = "all" | "miadi" | "screenwalk"

export async function listFeedReviews(kind: string | null, full: boolean) {
  return (await sql`
    SELECT r.id, r.kind, r.channel, r.created_at,
      COALESCE(NULLIF(BTRIM(v.title), ''), NULLIF(BTRIM(r.title), ''), 'Untitled review') AS title,
      LEFT(v.markdown, 8192) AS opening
    FROM reviews r
    LEFT JOIN review_versions v ON v.review_id = r.id AND v.version = r.latest_version
    WHERE (${kind}::text IS NULL OR r.kind = ${kind})
      AND v.data->>'type' IS NULL
    ORDER BY r.created_at DESC, r.id DESC
    LIMIT ${full ? null : 10}
  `) as { id: string; kind: string | null; channel: string | null; created_at: string; title: string; opening: string | null }[]
}

export async function listReviews(
  limit = 20,
  offset = 0,
  sort: ReviewSort = "recent",
  includeTyped = true,
  category: ReviewListCategory = "all",
) {
  // The SELECT is identical across sorts; only ORDER BY differs. We branch on a
  // fixed whitelist of sort values so no user input is ever interpolated into
  // the SQL text (all other values are still sent as bound parameters).
  if (sort === "created_desc") {
    return (await sql`
    SELECT r.id, r.video_url, r.video_id,
    COALESCE(NULLIF(BTRIM(r.title), ''), NULLIF(BTRIM(latest.title), ''), NULLIF(BTRIM(latest.data->>'title'), ''), 'Untitled review') AS title,
    r.channel, r.latest_version, latest.data->>'type' AS review_type, r.created_at, r.updated_at
    FROM reviews r
    LEFT JOIN review_versions latest ON latest.review_id = r.id AND latest.version = r.latest_version
    WHERE (${includeTyped}::boolean OR latest.data->>'type' IS NULL)
      AND CASE ${category}::text
        WHEN 'all' THEN TRUE
        WHEN 'miadi' THEN latest.data->>'type' IS NULL
        WHEN 'screenwalk' THEN latest.data->>'type' = 'screenwalk'
        ELSE FALSE
      END
    ORDER BY r.created_at DESC
    LIMIT ${limit} OFFSET ${offset}
    `) as ReviewRow[]
  }

  if (sort === "created_asc") {
    return (await sql`
    SELECT r.id, r.video_url, r.video_id,
    COALESCE(NULLIF(BTRIM(r.title), ''), NULLIF(BTRIM(latest.title), ''), NULLIF(BTRIM(latest.data->>'title'), ''), 'Untitled review') AS title,
    r.channel, r.latest_version, latest.data->>'type' AS review_type, r.created_at, r.updated_at
    FROM reviews r
    LEFT JOIN review_versions latest ON latest.review_id = r.id AND latest.version = r.latest_version
    WHERE (${includeTyped}::boolean OR latest.data->>'type' IS NULL)
      AND CASE ${category}::text
        WHEN 'all' THEN TRUE
        WHEN 'miadi' THEN latest.data->>'type' IS NULL
        WHEN 'screenwalk' THEN latest.data->>'type' = 'screenwalk'
        ELSE FALSE
      END
    ORDER BY r.created_at ASC
    LIMIT ${limit} OFFSET ${offset}
    `) as ReviewRow[]
  }

  return (await sql`
  SELECT r.id, r.video_url, r.video_id,
  COALESCE(NULLIF(BTRIM(r.title), ''), NULLIF(BTRIM(latest.title), ''), NULLIF(BTRIM(latest.data->>'title'), ''), 'Untitled review') AS title,
  r.channel, r.latest_version, latest.data->>'type' AS review_type, r.created_at, r.updated_at
  FROM reviews r
  LEFT JOIN review_versions latest ON latest.review_id = r.id AND latest.version = r.latest_version
  WHERE (${includeTyped}::boolean OR latest.data->>'type' IS NULL)
    AND CASE ${category}::text
      WHEN 'all' THEN TRUE
      WHEN 'miadi' THEN latest.data->>'type' IS NULL
      WHEN 'screenwalk' THEN latest.data->>'type' = 'screenwalk'
      ELSE FALSE
    END
  ORDER BY r.updated_at DESC
  LIMIT ${limit} OFFSET ${offset}
  `) as ReviewRow[]
}

/**
 * Phase-1 search: match a keyword, partial/full review UUID, or partial video
 * ID against the review's id, title, video ID/URL, channel, and latest Markdown.
 *
 * The return shape is a `ReviewRow` plus `matchedOn`/`score` so it satisfies
 * `ReviewSearchHit` structurally without this module importing the search layer
 * (which would create an import cycle). `q` is turned into a safely-escaped
 * `ILIKE` pattern so user-typed `%`, `_`, and `\` are treated as literals.
 */
export async function searchReviewsInDb(
  q: string,
  limit = 50,
): Promise<Array<ReviewRow & { matchedOn: "id" | "video_id" | "keyword"; score: number }>> {
  const trimmed = q.trim()
  if (!trimmed) return []

  // Escape LIKE metacharacters so the query is a literal substring match.
  const escaped = trimmed.replace(/[\\%_]/g, (c) => `\\${c}`)
  const pattern = `%${escaped}%`

  const rows = (await sql`
    SELECT r.id, r.video_url, r.video_id,
      COALESCE(
        NULLIF(BTRIM(r.title), ''),
        NULLIF(BTRIM(latest.title), ''),
        NULLIF(BTRIM(latest.data->>'title'), ''),
        'Untitled review'
      ) AS title,
      r.channel, r.latest_version, latest.data->>'type' AS review_type, r.created_at, r.updated_at,
      CASE
        WHEN COALESCE(r.video_id, '') ILIKE ${pattern}
          OR COALESCE(r.video_url, '') ILIKE ${pattern} THEN 'video_id'
        WHEN r.id::text ILIKE ${pattern} THEN 'id'
        ELSE 'keyword'
      END AS matched_on
    FROM reviews r
    LEFT JOIN review_versions latest
      ON latest.review_id = r.id
     AND latest.version = r.latest_version
    WHERE r.id::text ILIKE ${pattern}
       OR COALESCE(r.title, '') ILIKE ${pattern}
       OR COALESCE(latest.title, '') ILIKE ${pattern}
       OR COALESCE(latest.data->>'title', '') ILIKE ${pattern}
       OR COALESCE(r.video_id, '') ILIKE ${pattern}
       OR COALESCE(r.video_url, '') ILIKE ${pattern}
       OR COALESCE(r.channel, '') ILIKE ${pattern}
       OR COALESCE(latest.markdown, '') ILIKE ${pattern}
    ORDER BY
      CASE
        WHEN COALESCE(r.video_id, '') ILIKE ${pattern}
          OR COALESCE(r.video_url, '') ILIKE ${pattern} THEN 0
        WHEN r.id::text ILIKE ${pattern} THEN 1
        ELSE 2
      END,
      r.updated_at DESC
    LIMIT ${limit}
  `) as Array<ReviewRow & { matched_on: "id" | "video_id" | "keyword" }>

  return rows.map((row) => {
    const { matched_on, ...rest } = row
    return {
      ...(rest as ReviewRow),
      matchedOn: matched_on,
      score: matched_on === "keyword" ? 0.5 : 1,
    }
  })
}

export async function deleteReview(
  id: string,
): Promise<{ id: string; versionsDeleted: number } | null> {
  const rows = (await sql`
    WITH deleted_versions AS (
      DELETE FROM review_versions
      WHERE review_id = ${id}
      RETURNING id
    ), deleted_review AS (
      DELETE FROM reviews
      WHERE id = ${id}
      RETURNING id
    )
    SELECT deleted_review.id,
           (SELECT COUNT(*)::integer FROM deleted_versions) AS versions_deleted
    FROM deleted_review
  `) as Array<{ id: string; versions_deleted: number }>

  const deleted = rows[0]
  return deleted
    ? { id: deleted.id, versionsDeleted: deleted.versions_deleted }
    : null
}

/**
 * Runs the full pipeline for an existing review row and appends a new version:
 * Gemini watches the video (or analyzes a supplied transcript) -> structured
 * review -> persist -> bump review metadata.
 */
export async function importMarkdownVersion(input: {
  videoUrl: string
  videoId: string
  markdown: string
  title: string
}): Promise<{ review: ReviewRow; version: ReviewVersionRow }> {
  const meta = await fetchVideoMeta(input.videoId)
  const data: ReviewData = {
    title: input.title,
    videoTitle: meta?.title ?? undefined,
    channel: meta?.channel ?? undefined,
    summary: "Manually imported review.",
    aspects: [],
    coreAspect: {
      title: "Manual import",
      body: "This review was supplied as completed Markdown and stored verbatim.",
    },
    results: [],
  }

  const rows = (await sql`
    WITH existing AS (
      SELECT id
      FROM reviews
      WHERE video_id = ${input.videoId}
      ORDER BY updated_at DESC
      LIMIT 1
      FOR UPDATE
    ), created AS (
      INSERT INTO reviews (video_url, video_id, title, channel)
      SELECT ${input.videoUrl}, ${input.videoId}, ${input.title}, ${meta?.channel ?? null}
      WHERE NOT EXISTS (SELECT 1 FROM existing)
      RETURNING id
    ), target AS (
      SELECT id FROM existing
      UNION ALL
      SELECT id FROM created
      LIMIT 1
    ), next_version AS (
      SELECT target.id AS review_id,
             COALESCE(MAX(review_versions.version), 0) + 1 AS version
      FROM target
      LEFT JOIN review_versions ON review_versions.review_id = target.id
      GROUP BY target.id
    ), inserted AS (
      INSERT INTO review_versions
        (review_id, version, model, title, markdown, data, transcript_chars)
      SELECT review_id, version, ${MANUAL_IMPORT_MODEL}, ${input.title},
             ${input.markdown}, ${JSON.stringify(data)}::jsonb, NULL
      FROM next_version
      RETURNING *
    ), updated AS (
      UPDATE reviews
      SET latest_version = inserted.version,
          video_url = ${input.videoUrl},
          video_id = ${input.videoId},
          title = ${input.title},
          channel = COALESCE(${meta?.channel ?? null}, reviews.channel),
          updated_at = now()
      FROM inserted
      WHERE reviews.id = inserted.review_id
      RETURNING reviews.*
    )
    SELECT row_to_json(inserted.*) AS version
    FROM inserted
  `) as Array<{ version: ReviewVersionRow }>

  const version = rows[0]?.version
  if (!version) throw new Error("Manual review import failed.")
  await sql`UPDATE reviews SET latest_version = ${version.version}, updated_at = now()
    WHERE id = ${version.review_id} AND latest_version < ${version.version}`
  const review = await getReview(version.review_id)
  if (!review) throw new Error("Imported review could not be retrieved.")
  return { review, version }
}

/**
 * Row-level update of the source video for a review, without creating a new
 * version. Used when an operator only corrects a bad YouTube URL that an agent
 * flagged. Both `video_url` (canonical short form) and `video_id` are set.
 */
export async function updateReviewVideo(
  id: string,
  videoUrl: string,
  videoId: string,
): Promise<void> {
  await sql`
    UPDATE reviews
    SET video_url = ${videoUrl},
        video_id = ${videoId},
        updated_at = now()
    WHERE id = ${id}
  `
}

export async function storeEditedVersion(input: {
  review: ReviewRow
  markdown: string
  title: string
  videoUrl?: string
  videoId?: string
}): Promise<ReviewVersionRow> {
  const latest = await getLatestVersion(input.review.id)
  const previousData = latest?.data ?? {
    title: input.title,
    summary: "Manually edited review.",
    aspects: [],
    coreAspect: {
      title: "Manual edit",
      body: "This version was edited in the review manager.",
    },
    results: [],
  }
  const data: ReviewData = { ...previousData, title: input.title }

  const rows = (await sql`
    WITH locked_review AS (
      SELECT id
      FROM reviews
      WHERE id = ${input.review.id}
      FOR UPDATE
    ), next_version AS (
      SELECT locked_review.id AS review_id,
             COALESCE(MAX(review_versions.version), 0) + 1 AS version
      FROM locked_review
      LEFT JOIN review_versions ON review_versions.review_id = locked_review.id
      GROUP BY locked_review.id
    ), inserted AS (
      INSERT INTO review_versions
        (review_id, version, model, title, markdown, data, transcript_chars)
      SELECT review_id, version, 'manual-edit', ${input.title},
             ${input.markdown}, ${JSON.stringify(data)}::jsonb, NULL
      FROM next_version
      RETURNING *
    ), updated AS (
      UPDATE reviews
      SET latest_version = inserted.version,
          title = ${input.title},
          video_url = COALESCE(${input.videoUrl ?? null}, reviews.video_url),
          video_id = COALESCE(${input.videoId ?? null}, reviews.video_id),
          updated_at = now()
      FROM inserted
      WHERE reviews.id = inserted.review_id
      RETURNING reviews.id
    )
    SELECT row_to_json(inserted.*) AS version
    FROM inserted
  `) as Array<{ version: ReviewVersionRow }>

  const version = rows[0]?.version
  if (!version) throw new Error("Edited review version could not be stored.")
  return version
}

export async function generateAndStoreVersion(
  review: ReviewRow,
  transcript?: string,
  source?: ReviewSource,
): Promise<ReviewVersionRow> {
  const videoId = parseVideoId(review.video_url) ?? review.video_id ?? ""
  const meta = await fetchVideoMeta(videoId)

  const generated = await generateReview({
    videoUrl: review.video_url,
    videoId,
    transcript,
    source,
    title: meta?.title ?? undefined,
    channel: meta?.channel ?? undefined,
  })

  const nextVersion = review.latest_version + 1
  const data: ReviewData = generated.data
  const transcriptChars = transcript ? transcript.length : null

  // Resolved metadata: prefer oEmbed, then what the model identified.
  const resolvedTitle =
    source?.title || meta?.title || data.videoTitle || data.title || "Untitled review"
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
