import { neon } from "@neondatabase/serverless"

if (!process.env.DATABASE_URL) {
  // Surfaced at import time so misconfiguration is obvious in logs.
  console.log("[v0] DATABASE_URL is not set")
}

// Single shared SQL tagged-template client. All interpolations are sent as
// bound parameters, so this is safe against SQL injection.
export const sql = neon(process.env.DATABASE_URL!)

export type ReviewRow = {
  id: string
  video_url: string
  video_id: string | null
  title: string | null
  channel: string | null
  latest_version: number
  created_at: string
  updated_at: string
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
