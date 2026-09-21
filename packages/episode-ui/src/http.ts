/**
 * The one place in this package that reaches the network.
 *
 * Both hosts answer the same way: GET a text file returns
 * `{ content, contentType, size, revision }`, PUT `{ content, expectedRevision }`
 * returns the new state or 409 with `currentRevision`. Only the URLs and the
 * credential differ, so the host passes those and nothing else.
 */

import type { EpisodeFilesService, SaveOutcome } from "./episode-files.js"
import type { EpisodeFileView, EpisodeTextView } from "./types.js"

export interface HttpEpisodeFilesOptions {
  /** Where a text file is read (GET) and written (PUT). */
  fileUrl: (file: EpisodeFileView) => string
  /** Where media and documents are streamed. Defaults to `fileUrl`. */
  mediaUrl?: (file: EpisodeFileView) => string
  /** Extra request headers, read on every call (a token that can change). */
  headers?: () => Record<string, string>
}

function reason(payload: Record<string, unknown>, status: number): string {
  const text = payload.message ?? payload.error
  return typeof text === "string" && text ? text : `HTTP ${status}`
}

export function httpEpisodeFiles({ fileUrl, mediaUrl = fileUrl, headers }: HttpEpisodeFilesOptions): EpisodeFilesService {
  return {
    mediaUrl,
    async read(file) {
      const response = await fetch(fileUrl(file), { headers: headers?.(), cache: "no-store" })
      const payload = await response.json().catch(() => ({}))
      if (!response.ok || payload.success === false) throw new Error(reason(payload, response.status))
      return payload as EpisodeTextView
    },
    async save(file, content, expectedRevision): Promise<SaveOutcome> {
      const response = await fetch(fileUrl(file), {
        method: "PUT",
        headers: { "content-type": "application/json", ...headers?.() },
        body: JSON.stringify({ content, expectedRevision }),
      })
      const payload = await response.json().catch(() => ({}))
      if (response.ok && payload.success !== false) return { ok: true, loaded: payload as EpisodeTextView }
      if (response.status === 409 && payload.currentRevision) {
        return { ok: false, conflict: { currentRevision: payload.currentRevision }, message: payload.message }
      }
      return { ok: false, message: reason(payload, response.status) }
    },
  }
}
