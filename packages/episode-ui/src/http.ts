/**
 * The one place in this package that reaches the network.
 *
 * Both hosts answer the same way: GET a text file returns
 * `{ content, contentType, size, revision }`, PUT `{ content, expectedRevision }`
 * returns the new state or 409 with `currentRevision`. POST of an image's bytes
 * creates it and returns `{ file }`, or 409 when the name is taken. Only the URLs and the
 * credential differ, so the host passes those and nothing else.
 */

import type { EpisodeFilesService, SaveOutcome, UploadOutcome } from "./episode-files.js"
import type { EpisodeFileView, EpisodeTextView } from "./types.js"

export interface HttpEpisodeFilesOptions {
  /** Where a text file is read (GET) and written (PUT). */
  fileUrl: (file: EpisodeFileView) => string
  /** Where media and documents are streamed. Defaults to `fileUrl`. */
  mediaUrl?: (file: EpisodeFileView) => string
  /** Extra request headers, read on every call (a token that can change). */
  headers?: () => Record<string, string>
  /**
   * Where a new image is POSTed, its bytes as the body. Defaults to `fileUrl`
   * of the path it will have. Pass `null` for a host that takes no uploads.
   */
  uploadUrl?: ((relativePath: string) => string) | null
}

function reason(payload: Record<string, unknown>, status: number): string {
  const text = payload.message ?? payload.error
  return typeof text === "string" && text ? text : `HTTP ${status}`
}

function pending(relativePath: string): EpisodeFileView {
  return {
    relativePath,
    name: relativePath.split("/").pop() ?? relativePath,
    kind: "image",
    size: 0,
    modifiedAt: "",
    previewable: false,
    editable: false,
    guidance: false,
  }
}

export function httpEpisodeFiles({
  fileUrl,
  mediaUrl = fileUrl,
  headers,
  uploadUrl = (relativePath) => fileUrl(pending(relativePath)),
}: HttpEpisodeFilesOptions): EpisodeFilesService {
  const upload = uploadUrl
    ? async (relativePath: string, image: Blob): Promise<UploadOutcome> => {
        const response = await fetch(uploadUrl(relativePath), {
          method: "POST",
          headers: { "content-type": image.type || "application/octet-stream", ...headers?.() },
          body: image,
        })
        const payload = await response.json().catch(() => ({}))
        if (response.ok && payload.file) return { ok: true, file: payload.file as EpisodeFileView }
        return { ok: false, exists: response.status === 409, message: reason(payload, response.status) }
      }
    : undefined
  return {
    mediaUrl,
    ...(upload ? { upload } : {}),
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
