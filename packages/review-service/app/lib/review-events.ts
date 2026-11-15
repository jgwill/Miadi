import { buildReviewCreatedEvent } from "@miadi/hooks-core"
import { sql, type ReviewRow } from "@/lib/db"
import { sendFactoryWebhook } from "@/lib/factory-webhook"

const COLUMNS = ["created_event_status", "created_event_at"]
const SUCCESS_STATES = new Set(["accepted", "duplicate"])
const BY_PATTERN = /^[\p{L}\p{N}][\p{L}\p{N} ._'-]{0,39}$/u
let schemaPromise: Promise<void> | null = null

export function ensureReviewEventsSchema() {
  if (!schemaPromise) {
    schemaPromise = (async () => {
      const rows = await sql`
        SELECT column_name FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = 'reviews'
          AND column_name = ANY(${COLUMNS})
      ` as { column_name: string }[]
      const present = new Set(rows.map(row => row.column_name))
      if (!COLUMNS.every(column => present.has(column))) {
        throw new Error("Review announcement schema migration is required.")
      }
    })().catch(error => {
      schemaPromise = null
      throw error
    })
  }
  return schemaPromise
}

export function parseCreatedEventBy(value: unknown): string | null {
  if (value === undefined) return "agent"
  if (typeof value !== "string") return null
  const by = value.trim()
  return BY_PATTERN.test(by) ? by : null
}

export function serializeCreatedEventFields(review: ReviewRow) {
  return {
    created_event_status: review.created_event_status ?? null,
    created_event_at: review.created_event_at ?? null,
  }
}

export type CreatedEventResult = {
  id: string
  created_event_status: string
  created_event_at: string | null
}

export async function announceReviewCreated(
  review: ReviewRow,
  { by, kind }: { by: string; kind: "person" | "agent" },
): Promise<CreatedEventResult> {
  let status = "not configured"
  try {
    await ensureReviewEventsSchema()
    const base = process.env.MIADI_FACTORY_WEBHOOK_URL
    if (base) {
      try {
        const url = new URL("/api/factory/review-events", base)
        if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) {
          throw new Error("Invalid factory webhook URL.")
        }
        const event = buildReviewCreatedEvent({
          review: {
            id: review.id,
            version: 1,
            video_id: review.video_id ?? undefined,
            video_url: review.video_url,
            title: review.title ?? undefined,
          },
          created_by: { kind, name: by },
          created_at: new Date(review.created_at).toISOString(),
        })
        status = await sendFactoryWebhook(url.toString(), "review.created", JSON.stringify(event), SUCCESS_STATES)
      } catch (error) {
        status = `not sent · ${error instanceof Error ? error.message : "Announcement failed."}`
      }
    }
    const at = new Date().toISOString()
    const rows = await sql`
      UPDATE reviews SET created_event_status = ${status}, created_event_at = ${at}
      WHERE id = ${review.id}
      RETURNING id, created_event_status, created_event_at
    ` as CreatedEventResult[]
    if (!rows[0]) throw new Error("Review no longer exists.")
    return rows[0]
  } catch {
    // The review is already committed. An unavailable status store must not fail creation.
    console.error("Review announcement status could not be stored", { id: review.id })
    return { id: review.id, created_event_status: `not persisted · ${status}`, created_event_at: null }
  }
}
