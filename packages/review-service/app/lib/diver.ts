import { createHmac, randomUUID } from "node:crypto"
import { sql, type ReviewRow } from "@/lib/db"

const DIVER_COLUMNS = [
  "diver_ready_version",
  "diver_ready_at",
  "diver_ready_by",
  "diver_webhook_status",
  "diver_webhook_at",
] as const
const BY_PATTERN = /^[\p{L}\p{N}][\p{L}\p{N} ._'-]{0,39}$/u
const SUCCESS_STATES = new Set(["queued", "already-queued", "cancelled", "not-pending"])

let schemaPromise: Promise<void> | null = null

export function ensureDiverSchema() {
  if (!schemaPromise) {
    schemaPromise = (async () => {
      const rows = (await sql`
        SELECT column_name
        FROM information_schema.columns
        WHERE table_schema = 'public'
          AND table_name = 'reviews'
          AND column_name = ANY(${DIVER_COLUMNS as unknown as string[]})
      `) as { column_name: string }[]
      const present = new Set(rows.map((row) => row.column_name))
      if (DIVER_COLUMNS.every((column) => present.has(column))) return
      await sql`
        ALTER TABLE reviews
          ADD COLUMN IF NOT EXISTS diver_ready_version integer,
          ADD COLUMN IF NOT EXISTS diver_ready_at timestamptz,
          ADD COLUMN IF NOT EXISTS diver_ready_by text,
          ADD COLUMN IF NOT EXISTS diver_webhook_status text,
          ADD COLUMN IF NOT EXISTS diver_webhook_at timestamptz
      `
    })().catch((error) => {
      schemaPromise = null
      throw error
    })
  }
  return schemaPromise
}

export type DiverState = Pick<
  ReviewRow,
  | "id"
  | "diver_ready_version"
  | "diver_ready_at"
  | "diver_ready_by"
  | "diver_webhook_status"
  | "diver_webhook_at"
>

type SetDiverInput = {
  ready: boolean
  version?: number
  by?: string
  kind: "person" | "agent"
  force?: boolean
}

export class DiverError extends Error {
  constructor(message: string, public status: number) {
    super(message)
  }
}

function publicReviewUrl(id: string) {
  const host = process.env.VERCEL_PROJECT_PRODUCTION_URL
  return `${host ? `https://${host}` : "https://miadi-review-service.vercel.app"}/review/${id}`
}

async function sendWebhook(args: {
  review: ReviewRow
  event: "review.ready_for_diver" | "review.diver_unready"
  version: number
  by: string
  kind: "person" | "agent"
  markedAt: string
}) {
  const url = process.env.MIADI_FACTORY_WEBHOOK_URL
  const secret = process.env.MIADI_FACTORY_WEBHOOK_SECRET
  if (!url || !secret) return "not configured"

  const bodyValue = {
    event: args.event,
    review: {
      id: args.review.id,
      version: args.version,
      ...(args.event === "review.ready_for_diver"
        ? {
            title: args.review.title ?? "Untitled review",
            url: publicReviewUrl(args.review.id),
            video_url: args.review.video_url,
          }
        : { url: publicReviewUrl(args.review.id) }),
    },
    marked_by: { kind: args.kind, name: args.by },
    marked_at: new Date(args.markedAt).toISOString(),
    sent_at: new Date().toISOString(),
  }
  const body = JSON.stringify(bodyValue)
  const signature = createHmac("sha256", secret).update(body).digest("hex")
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 10_000)

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-miadi-event": args.event,
        "x-miadi-delivery": randomUUID(),
        "x-miadi-signature": `sha256=${signature}`,
        ...(process.env.MIADI_FACTORY_DRY_RUN_2 === "1"
          ? { "x-miadi-dry-run": "1" }
          : {}),
      },
      body,
      signal: controller.signal,
      cache: "no-store",
    })
    const payload = await response.json().catch(() => null) as { state?: string } | null
    return response.ok && payload?.state && SUCCESS_STATES.has(payload.state)
      ? payload.state
      : `HTTP ${response.status}`
  } catch {
    return "unreachable"
  } finally {
    clearTimeout(timeout)
  }
}

export async function getDiverReview(id: string) {
  await ensureDiverSchema()
  const rows = (await sql`SELECT * FROM reviews WHERE id = ${id} LIMIT 1`) as ReviewRow[]
  return rows[0] ?? null
}

export async function setDiverReady(id: string, input: SetDiverInput): Promise<DiverState> {
  await ensureDiverSchema()
  const review = await getDiverReview(id)
  if (!review) throw new DiverError("Review not found.", 404)

  if (input.ready) {
    const version = input.version ?? review.latest_version
    if (!Number.isInteger(version) || version <= 0) throw new DiverError("Version must be a positive integer.", 400)
    const by = (input.by ?? (input.kind === "person" ? "Guillaume" : "agent")).trim()
    if (!BY_PATTERN.test(by)) throw new DiverError("Invalid marked-by name.", 400)
    const versions = (await sql`
      SELECT title FROM review_versions WHERE review_id = ${id} AND version = ${version} LIMIT 1
    `) as { title: string | null }[]
    if (!versions.length) throw new DiverError("Version not found.", 404)
    const webhookReview = { ...review, title: versions[0].title ?? review.title }

    const alreadyMarked = review.diver_ready_version === version
    const delivered = review.diver_webhook_status === "queued" || review.diver_webhook_status === "already-queued"
    if (alreadyMarked && delivered && !input.force) return review

    const markedAt = alreadyMarked && review.diver_ready_at
      ? review.diver_ready_at
      : new Date().toISOString()
    if (!alreadyMarked) {
      await sql`
        UPDATE reviews SET diver_ready_version = ${version}, diver_ready_at = ${markedAt},
          diver_ready_by = ${by}, diver_webhook_status = NULL, diver_webhook_at = NULL
        WHERE id = ${id}
      `
    }
    const status = await sendWebhook({
      review: webhookReview,
      event: "review.ready_for_diver",
      version,
      by,
      kind: input.kind,
      markedAt,
    })
    const sentAt = new Date().toISOString()
    const rows = (await sql`
      UPDATE reviews SET diver_webhook_status = ${status}, diver_webhook_at = ${sentAt}
      WHERE id = ${id} RETURNING *
    `) as ReviewRow[]
    return rows[0]
  }

  if (review.diver_ready_version == null) return review
  const version = review.diver_ready_version
  const by = (input.by ?? review.diver_ready_by ?? (input.kind === "person" ? "Guillaume" : "agent")).trim()
  if (!BY_PATTERN.test(by)) throw new DiverError("Invalid marked-by name.", 400)
  const markedAt = review.diver_ready_at ?? new Date().toISOString()
  await sql`
    UPDATE reviews SET diver_ready_version = NULL, diver_ready_at = NULL, diver_ready_by = NULL
    WHERE id = ${id}
  `
  const status = await sendWebhook({
    review,
    event: "review.diver_unready",
    version,
    by,
    kind: input.kind,
    markedAt,
  })
  const sentAt = new Date().toISOString()
  const rows = (await sql`
    UPDATE reviews SET diver_webhook_status = ${status}, diver_webhook_at = ${sentAt}
    WHERE id = ${id} RETURNING *
  `) as ReviewRow[]
  return rows[0]
}

export function serializeDiverFields(review: DiverState) {
  return {
    diver_ready_version: review.diver_ready_version ?? null,
    diver_ready_at: review.diver_ready_at ?? null,
    diver_ready_by: review.diver_ready_by ?? null,
    diver_webhook_status: review.diver_webhook_status ?? null,
    diver_webhook_at: review.diver_webhook_at ?? null,
  }
}

export function serializeDiverState(review: DiverState) {
  return { id: review.id, ...serializeDiverFields(review) }
}
