/**
 * Turning a take into words.
 *
 * Extracted from `web/pixel-recorder.js` (`transcribeAudio`, lines ~536-619 of
 * the 9241-line monolith) rather than reinvented: same hosted service, same
 * model, same two requests. The behavior that mattered is preserved exactly —
 *
 *   - **two renderings, both from the audio.** The spoken-language transcription
 *     and the English rendering are separate requests to separate endpoints
 *     (`/audio/transcriptions` and `/audio/translations`). The English is never
 *     produced by translating the transcription, which is what keeps them
 *     independent readings of the same moment.
 *   - **a credential gate, stated plainly.** With no key the operation declines
 *     with a reason and leaves the take exactly as it was. It does not throw.
 *
 * What deliberately did *not* come across: the monolith wrote the sidecar to
 * disk as a side effect. Here the record is returned and the caller decides —
 * this package stays filesystem-light and never writes into a musician's
 * library.
 */

import { basename } from "node:path"

import { adviseCorrections, type SemanticCorrection } from "./corrections.js"
import type { TranscriptionSidecar } from "./sidecar.js"

export const DEFAULT_MODEL = "whisper-large-v3"
export const DEFAULT_ENDPOINT = "https://api.groq.com/openai/v1"

export interface TranscribeOptions {
  /** Access key. Defaults to `GROQ_API_KEY` from the environment. */
  apiKey?: string
  /** Language actually spoken. Default `fr`, which is what the recorder captures. */
  spokenLang?: string
  model?: string
  /** Service base URL, for pointing at a compatible endpoint. */
  endpoint?: string
  /** Injectable for tests; defaults to global `fetch`. */
  fetchImpl?: typeof fetch
  /** Environment to read the key from. Defaults to `process.env`. */
  env?: Record<string, string | undefined>
  /** Attach the semantic-correction advisory to the result. Default true. */
  advise?: boolean
}

export type TranscribeDeclineReason =
  /** No access key — the gate the spec names. */
  | "missing-credential"
  /** The audio was not readable. */
  | "audio-unreadable"
  /** The hosted service refused or failed. */
  | "service-error"

export type TranscribeOutcome =
  | { ok: true; sidecar: TranscriptionSidecar }
  | { ok: false; reason: TranscribeDeclineReason; message: string }

/**
 * Ask a take to become words.
 *
 * Resolves — never rejects — for every condition the spec names as a decline, so
 * a caller handles "no key" and "service down" on the same code path as success.
 * The audio is read and nothing is written.
 */
export async function transcribeTake(
  audio: Uint8Array | ArrayBuffer,
  filename: string,
  options: TranscribeOptions = {},
): Promise<TranscribeOutcome> {
  const env = options.env ?? (typeof process === "undefined" ? {} : process.env)
  const apiKey = options.apiKey ?? env.GROQ_API_KEY

  if (apiKey === undefined || apiKey.length === 0) {
    return {
      ok: false,
      reason: "missing-credential",
      message:
        "Transcription needs an access key for the hosted service. Set GROQ_API_KEY (the recorder reads it from ~/.env). The take is unchanged.",
    }
  }

  const bytes = audio instanceof ArrayBuffer ? new Uint8Array(audio) : audio
  if (bytes.byteLength === 0) {
    return { ok: false, reason: "audio-unreadable", message: `Take '${filename}' holds no audio.` }
  }

  const doFetch = options.fetchImpl ?? globalThis.fetch
  if (typeof doFetch !== "function") {
    return {
      ok: false,
      reason: "service-error",
      message: "No fetch implementation available in this runtime.",
    }
  }

  const spokenLang = options.spokenLang ?? "fr"
  const model = options.model ?? DEFAULT_MODEL
  const endpoint = (options.endpoint ?? DEFAULT_ENDPOINT).replace(/\/+$/, "")
  const name = basename(filename)

  try {
    // Both renderings are asked of the audio itself. Sequential, not parallel:
    // the hosted service rate-limits, and a take is worth more than a second.
    const spoken = await callGroq(doFetch, `${endpoint}/audio/transcriptions`, apiKey, {
      bytes, name, model, language: spokenLang,
    })
    if (!spoken.ok) return spoken.failure

    const english = await callGroq(doFetch, `${endpoint}/audio/translations`, apiKey, {
      bytes, name, model,
    })
    if (!english.ok) return english.failure

    const sidecar: TranscriptionSidecar = {
      filename: name,
      timestamp: new Date().toISOString(),
      spoken: spoken.text,
      english: english.text,
      spokenLang,
      raw: {
        filename: name,
        timestamp: new Date().toISOString(),
        // The recorder's on-disk key, so a sidecar written from this stays
        // readable by the existing recorder UI.
        french: spoken.text,
        english: english.text,
      },
    }

    if (options.advise !== false) {
      const corrections: SemanticCorrection[] = [
        ...adviseCorrections(spoken.text, { lang: spokenLang }),
        ...adviseCorrections(english.text, { lang: "en" }),
      ]
      // Advisory only. The transcription text above is left exactly as returned.
      if (corrections.length > 0) sidecar.corrections = corrections
    }

    return { ok: true, sidecar }
  } catch (error) {
    return {
      ok: false,
      reason: "service-error",
      message: `Transcription service call failed: ${(error as Error).message}`,
    }
  }
}

type GroqResult =
  | { ok: true; text: string }
  | { ok: false; failure: Extract<TranscribeOutcome, { ok: false }> }

async function callGroq(
  doFetch: typeof fetch,
  url: string,
  apiKey: string,
  request: { bytes: Uint8Array; name: string; model: string; language?: string },
): Promise<GroqResult> {
  const form = new FormData()
  const view = new Uint8Array(request.bytes)
  form.append("file", new Blob([view], { type: "audio/mp4" }), request.name)
  form.append("model", request.model)
  if (request.language !== undefined) form.append("language", request.language)

  const response = await doFetch(url, {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}` },
    body: form,
  })

  if (!response.ok) {
    const detail = await response.text().catch(() => "")
    return {
      ok: false,
      failure: {
        ok: false,
        reason: "service-error",
        message: `${url} returned ${response.status}: ${detail.slice(0, 400)}`,
      },
    }
  }

  const payload = (await response.json()) as { text?: unknown }
  if (typeof payload.text !== "string") {
    return {
      ok: false,
      failure: {
        ok: false,
        reason: "service-error",
        message: `${url} returned no text field.`,
      },
    }
  }

  return { ok: true, text: payload.text }
}
