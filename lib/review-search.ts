/**
 * Reviews on their own (jgwill/Miadi#1032): a review found by its id or by the
 * words of its title, whether or not an episode holds it, with every episode
 * the reader may see that holds it.
 *
 * - An id (the review's page address, its /json form, `miadi-review:<id>` or
 *   the id) is read from the review's public page. No token is used.
 * - Words are looked for in the titles the reader's episodes recorded for the
 *   reviews they hold, and, for a person who is signed in, in the review
 *   service's own search (`/api/reviews/search`) with this host's review
 *   token. The token is read the way the connector and the miadi-review skill
 *   read it: `MIADI_REVIEW_TOKEN`, then that one key in
 *   `${MIADI_REVIEW_ENV_FILE:-~/.env}`. It never leaves the server.
 */

import { existsSync, readFileSync } from "node:fs"
import { homedir } from "node:os"
import { join } from "node:path"
import type { ReferenceHolder } from "@miadi/reference-ui"
import { heldReviewsFor, reviewHoldersFor, reviewServiceBase } from "@/app/chronicle/lib/artefactRef"

const REVIEW_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const TIMEOUT_MS = 8_000

export interface ReviewHit {
  id: string
  ref: string
  /** The review's page on the review service. */
  url: string
  title: string | null
  /** Every episode the reader may see that holds it, newest first. */
  holders: ReferenceHolder[]
}

/**
 * Whether the review service's own search was asked: `id` (the review was read
 * by its id), `searched`, `signed_out` (a visitor's words stay on this host),
 * `unavailable` (this host has no review token) or `failed`.
 */
export type ReviewServiceState = "id" | "searched" | "signed_out" | "unavailable" | "failed"

export function reviewServiceToken(env: NodeJS.ProcessEnv = process.env, home: string = homedir()): string | undefined {
  const set = env.MIADI_REVIEW_TOKEN?.trim()
  if (set) return set
  const file = env.MIADI_REVIEW_ENV_FILE || join(home, ".env")
  if (!existsSync(/*turbopackIgnore: true*/ file)) return undefined
  for (const line of readFileSync(/*turbopackIgnore: true*/ file, "utf8").split("\n")) {
    const m = line.match(/^\s*(?:export\s+)?MIADI_REVIEW_TOKEN\s*=\s*(.*)\s*$/)
    if (m) return m[1].replace(/^['"]|['"]$/g, "") || undefined
  }
  return undefined
}

/** The review a query names by its id, or null when it names none. */
export function reviewIdOf(query: string): string | null {
  const s = query.trim().replace(/^miadi-review:(?:\/\/)?/i, "").replace(/^review:/i, "")
  const fromUrl = s.match(/\/review\/([0-9a-f-]{36})(?:[/?#]|$)/i)
  const id = fromUrl ? fromUrl[1] : s
  return REVIEW_ID.test(id) ? id.toLowerCase() : null
}

const tidy = (title: unknown): string | null => (typeof title === "string" && title.trim() ? title.replace(/\s+/g, " ").trim().slice(0, 200) : null)

async function serviceJson(url: string, token?: string): Promise<{ status: number; body: unknown }> {
  const response = await fetch(url, {
    headers: { accept: "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
    signal: AbortSignal.timeout(TIMEOUT_MS),
    cache: "no-store",
  })
  return { status: response.status, body: response.ok ? await response.json().catch(() => null) : null }
}

export async function searchReviews(
  query: string,
  options: { visible: ReadonlySet<string> | null; signedIn: boolean; limit?: number; env?: NodeJS.ProcessEnv },
): Promise<{ reviews: ReviewHit[]; service: ReviewServiceState }> {
  const env = options.env ?? process.env
  const base = reviewServiceBase(env)
  const limit = options.limit ?? 10
  const held = heldReviewsFor(options.visible)
  const hit = (id: string, title: string | null): ReviewHit => ({
    id,
    ref: `miadi-review:${id}`,
    url: `${base}/review/${id}`,
    title,
    holders: reviewHoldersFor(id, options.visible),
  })

  const id = reviewIdOf(query)
  if (id) {
    const recorded = tidy(held.find((r) => r.id === id)?.title)
    try {
      const { status, body } = await serviceJson(`${base}/review/${id}/json`)
      if (status === 200) return { reviews: [hit(id, tidy((body as { title?: unknown } | null)?.title) ?? recorded)], service: "id" }
      if (status === 404) return { reviews: recorded !== null || held.some((r) => r.id === id) ? [hit(id, recorded)] : [], service: "id" }
      return { reviews: held.some((r) => r.id === id) ? [hit(id, recorded)] : [], service: "failed" }
    } catch {
      return { reviews: held.some((r) => r.id === id) ? [hit(id, recorded)] : [], service: "failed" }
    }
  }

  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  const local = held.filter((r) => {
    const hay = `${r.title ?? ""} ${r.id}`.toLowerCase()
    return words.every((w) => hay.includes(w))
  })

  let service: ReviewServiceState = "signed_out"
  const found: ReviewHit[] = []
  if (options.signedIn) {
    const token = reviewServiceToken(env)
    if (!token) service = "unavailable"
    else {
      try {
        const { status, body } = await serviceJson(`${base}/api/reviews/search?${new URLSearchParams({ q: query, limit: String(limit) })}`, token)
        if (status === 200) {
          service = "searched"
          const rows = ((body as { results?: unknown[]; reviews?: unknown[] } | null)?.results ?? (body as { reviews?: unknown[] } | null)?.reviews ?? []) as Array<{ id?: unknown; title?: unknown }>
          for (const row of rows) {
            if (typeof row.id === "string" && REVIEW_ID.test(row.id)) found.push(hit(row.id.toLowerCase(), tidy(row.title)))
          }
        } else service = "failed"
      } catch {
        service = "failed"
      }
    }
  }
  for (const r of local) {
    if (!found.some((f) => f.id === r.id)) found.push(hit(r.id, tidy(r.title)))
  }
  return { reviews: found.slice(0, limit), service }
}
