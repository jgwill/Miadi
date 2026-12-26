import type { ReviewRow } from "./db"
import { searchReviewsInDb } from "./reviews-store"

/**
 * A single search result. It is a normal review row plus lightweight ranking
 * metadata so the UI (and future providers) can explain *why* something
 * matched and order results consistently.
 */
export type ReviewSearchHit = ReviewRow & {
  /** Coarse relevance score in [0,1]. Higher is more relevant. */
  score: number
  /** Which signal produced the match. Phase 2 will add "semantic". */
  matchedOn: "id" | "video_id" | "keyword" | "semantic"
  /** Optional human-readable snippet explaining the match (phase 2). */
  snippet?: string
}

export type ReviewSearchOptions = {
  limit?: number
}

/**
 * The pluggable contract every search backend implements. Phase 1 ships a
 * Postgres keyword + UUID provider; phase 2 will add an Upstash Search provider
 * for semantic search by implementing this same interface and registering it in
 * `selectProvider()` below — no call sites need to change.
 */
export interface ReviewSearchProvider {
  readonly id: string
  search(
    query: string,
    options?: ReviewSearchOptions,
  ): Promise<ReviewSearchHit[]>
}

/**
 * Phase 1 — keyword and UUID (partial or full) search backed by Postgres
 * `ILIKE`. Cheap, index-friendly enough for the current catalog size, and
 * requires no extra infrastructure.
 */
const keywordProvider: ReviewSearchProvider = {
  id: "postgres-keyword",
  async search(query, options) {
    const q = query.trim()
    if (!q) return []
    return searchReviewsInDb(q, options?.limit ?? 50)
  },
}

/**
 * Chooses the active provider. Phase 2 will return an Upstash-backed semantic
 * provider when its env vars are configured, e.g.:
 *
 *   if (process.env.UPSTASH_SEARCH_REST_URL) return upstashSemanticProvider
 *
 * falling back to the keyword provider otherwise.
 */
function selectProvider(): ReviewSearchProvider {
  return keywordProvider
}

export function getReviewSearchProvider(): ReviewSearchProvider {
  return selectProvider()
}

/** Convenience entry point used by the UI. */
export async function searchReviews(
  query: string,
  options?: ReviewSearchOptions,
): Promise<ReviewSearchHit[]> {
  return getReviewSearchProvider().search(query, options)
}
