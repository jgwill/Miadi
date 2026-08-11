/**
 * Transcription — the Groq contract, extracted whole from gmtermux
 * `web/pixel/transcription.js` (capture-service.spec.md §3), behind an
 * interface so tests never touch the live API.
 *
 * The contract, verbatim from the spec:
 *
 * - Two calls per take, model `whisper-large-v3`: a transcription in the
 *   original language, then an English translation.
 * - Auth `Bearer $GROQ_API_KEY`, read from `~/.env`. No key → the verb
 *   refuses with a plain message; the take is untouched.
 * - The result is cached as `<stem>.json` beside the audio file, so the same
 *   take is never sent twice. **The sidecar name is load-bearing** — it is the
 *   convention forgewright already reads — and it is distinct from the
 *   provenance sidecar (`<file>.take.json`); neither replaces the other.
 * - A transcript is a derived artifact; the take it derives from stays
 *   `captured`.
 *
 * The ancestor hard-coded `french`/`english` keys in the sidecar. This
 * implementation parameterizes the original language while keeping the
 * ancestor's keys populated (`english` always; `french` when the language is
 * `fr`), so the reader that exists today keeps reading.
 */

import { promises as fs } from "node:fs"
import { homedir } from "node:os"
import path from "node:path"
import { mimeOf } from "./http.js"

export const GROQ_TRANSCRIPTIONS_URL =
  "https://api.groq.com/openai/v1/audio/transcriptions"
export const GROQ_TRANSLATIONS_URL =
  "https://api.groq.com/openai/v1/audio/translations"
export const GROQ_MODEL = "whisper-large-v3"
export const GROQ_KEY_ENV = "GROQ_API_KEY"

/** The refusal a transcribe verb answers when no capability is present. */
export class TranscriptionUnavailableError extends Error {
  constructor(message: string) {
    super(message)
    this.name = "TranscriptionUnavailableError"
  }
}

export interface TranscriptionResult {
  /** The original-language text. */
  transcription: string
  /** The English text. */
  translation: string
  model: string
  language: string
}

export interface Transcriber {
  readonly name: string
  transcribe(
    filepath: string,
    filename: string,
    options?: { language?: string },
  ): Promise<TranscriptionResult>
}

/** `KEY=VALUE` lines; `export ` prefixes and surrounding quotes tolerated. */
export function parseEnvFile(content: string): Record<string, string> {
  const values: Record<string, string> = {}
  for (const line of content.split("\n")) {
    const trimmed = line.trim()
    if (trimmed.length === 0 || trimmed.startsWith("#")) continue
    const match = /^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)=(.*)$/.exec(trimmed)
    if (!match) continue
    let value = match[2].trim()
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1)
    }
    values[match[1]] = value
  }
  return values
}

export interface GroqKeyOptions {
  env?: NodeJS.ProcessEnv
  /** Default: `~/.env`, per the contract. */
  envFilePath?: string
}

/** The key from the process environment, else from `~/.env`, else null. */
export async function readGroqKey(options: GroqKeyOptions = {}): Promise<string | null> {
  const env = options.env ?? process.env
  const fromEnv = env[GROQ_KEY_ENV]
  if (fromEnv && fromEnv.length > 0) return fromEnv
  const envFilePath = options.envFilePath ?? path.join(homedir(), ".env")
  try {
    const content = await fs.readFile(envFilePath, "utf8")
    const value = parseEnvFile(content)[GROQ_KEY_ENV]
    return value && value.length > 0 ? value : null
  } catch {
    return null
  }
}

/** `<stem>.json` beside the take — extension replaced, name load-bearing. */
export function transcriptionSidecarPath(filepath: string): string {
  return filepath.replace(/\.[^.]+$/, ".json")
}

/** What the sidecar holds — the ancestor's keys plus the parameterized ones. */
export interface TranscriptionSidecar {
  filename: string
  timestamp: string
  language: string
  model: string
  /** Original-language text. */
  transcription: string
  /** English text. */
  translation: string
  /** Ancestor key: present when the original language is `fr`. */
  french?: string
  /** Ancestor key: always the English text. */
  english: string
}

export function buildSidecar(
  filename: string,
  result: TranscriptionResult,
  now: Date = new Date(),
): TranscriptionSidecar {
  return {
    filename,
    timestamp: now.toISOString(),
    language: result.language,
    model: result.model,
    transcription: result.transcription,
    translation: result.translation,
    ...(result.language === "fr" ? { french: result.transcription } : {}),
    english: result.translation,
  }
}

export interface GroqTranscriberOptions {
  /** Yields the key, or null to refuse. Default: {@link readGroqKey}. */
  keyProvider?: () => Promise<string | null>
  fetchImpl?: typeof fetch
  /** Language sent on the transcription call when the request names none. */
  defaultLanguage?: string
  /** Per-call timeout. Whisper on a long take is slow; default 120s. */
  timeoutMs?: number
}

export class GroqTranscriber implements Transcriber {
  readonly name = `groq-${GROQ_MODEL}`
  private readonly keyProvider: () => Promise<string | null>
  private readonly fetchImpl: typeof fetch
  private readonly defaultLanguage: string
  private readonly timeoutMs: number

  constructor(options: GroqTranscriberOptions = {}) {
    this.keyProvider = options.keyProvider ?? (() => readGroqKey())
    this.fetchImpl = options.fetchImpl ?? fetch
    this.defaultLanguage = options.defaultLanguage ?? "fr"
    this.timeoutMs = options.timeoutMs ?? 120_000
  }

  private async call(
    url: string,
    key: string,
    file: File,
    language?: string,
  ): Promise<string> {
    const form = new FormData()
    form.append("file", file)
    form.append("model", GROQ_MODEL)
    if (language) form.append("language", language)
    const response = await this.fetchImpl(url, {
      method: "POST",
      headers: { authorization: `Bearer ${key}` },
      body: form,
      signal: AbortSignal.timeout(this.timeoutMs),
    })
    if (!response.ok) {
      throw new Error(`Groq refused (${response.status}): ${await response.text()}`)
    }
    const body = (await response.json()) as { text?: unknown }
    if (typeof body.text !== "string") {
      throw new Error("Groq answered without a text field")
    }
    return body.text
  }

  async transcribe(
    filepath: string,
    filename: string,
    options: { language?: string } = {},
  ): Promise<TranscriptionResult> {
    const key = await this.keyProvider()
    if (!key) {
      throw new TranscriptionUnavailableError(
        `Groq API key not configured (add ${GROQ_KEY_ENV} to ~/.env)`,
      )
    }
    const language = options.language ?? this.defaultLanguage
    const bytes = await fs.readFile(filepath)
    const file = new File([bytes], filename, { type: mimeOf(filename) })
    // Call 1 — transcription, original language.
    const transcription = await this.call(GROQ_TRANSCRIPTIONS_URL, key, file, language)
    // Call 2 — translation, English; the endpoint takes no language.
    const translation = await this.call(GROQ_TRANSLATIONS_URL, key, file)
    return { transcription, translation, model: GROQ_MODEL, language }
  }
}
