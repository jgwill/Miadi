import type { TranscriptProvenance } from "./transcript-metadata"
import { neon, type NeonQueryFunction } from "@neondatabase/serverless"

// Lazily created so that importing this module during the build (page-data
// collection) does not require DATABASE_URL. The client is only instantiated
// on the first query at runtime.
let _sql: NeonQueryFunction<false, false> | null = null

export function getSql(): NeonQueryFunction<false, false> {
  if (!_sql) {
    const url = process.env.DATABASE_URL
    if (!url) throw new Error("DATABASE_URL is not set")
    _sql = neon(url)
  }
  return _sql
}

// Single shared SQL tagged-template client. All interpolations are sent as
// bound parameters, so this is safe against SQL injection. Calling it forwards
// to the lazily-initialized underlying Neon client.
export const sql: NeonQueryFunction<false, false> = ((
  strings: TemplateStringsArray,
  ...values: unknown[]
) => getSql()(strings, ...values)) as NeonQueryFunction<false, false>

export type ReviewRow = {
  id: string
  video_url: string
  video_id: string | null
  title: string | null
  channel: string | null
  latest_version: number
  review_type?: string | null
  created_at: string
  updated_at: string
  /** Only populated by queries that SELECT * (not by list/search). */
  transcript?: string | null
  transcript_sha256?: string | null
  transcript_provenance?: TranscriptProvenance | null
  transcript_source?: string | null
  transcript_updated_at?: string | null
  kind?: string | null
  review_status?: string | null
  workflow_kind?: string | null
  workflow_version?: number | null
  workflow_requested_at?: string | null
  workflow_requested_by?: string | null
  workflow_status?: string | null
  workflow_at?: string | null
  kind_suggestion?: string | null
  kind_suggestion_confidence?: number | null
  kind_suggestion_by?: string | null
  kind_suggestion_at?: string | null
  transcript_speakers?: Record<string, { name: string; by: string; at: string }> | null
  diver_ready_version?: number | null
  diver_ready_at?: string | null
  diver_ready_by?: string | null
  diver_webhook_status?: string | null
  diver_webhook_at?: string | null
  created_event_status?: string | null
  created_event_at?: string | null
}

export type ReviewVersionRow = {
  id: string
  review_id: string
  version: number
  model: string
  title: string | null
  markdown: string
  data: ReviewData
  transcript_chars: number | null
  created_at: string
}

export type ReviewAspect = {
  title: string
  body: string
  timestamp?: string
}

export type ReviewResult = {
  title: string
  body: string
  timestamp?: string
}

// The structured shape produced by the LLM, mirroring the user's review format.
export type ReviewData = {
  title: string
  videoTitle?: string
  channel?: string
  summary: string
  aspects: ReviewAspect[]
  coreAspect: {
    title: string
    body: string
    timestamp?: string
  }
  results: ReviewResult[]
}
