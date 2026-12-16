/**
 * A message a person sends to a companion: their recorded voice, the words they typed and the
 * pictures they attached, as one event (jgwill/Miadi, Episode 587, take 261216055129).
 *
 * This module is browser-safe and holds no path, URL or token. `./node` keeps a message until its
 * recording is sent, `./extras` is the small control a page shows.
 */

export const COMPANION_MESSAGE_EVENT = "companion.message.sent"
/** The envelope's version. It follows the fields of `MiadiEventEnvelope` 0.1.0. */
export const COMPANION_MESSAGE_SCHEMA_VERSION = "0.1.0"

/** The file that holds the message in its take's folder, and the folder of its pictures. */
export const MESSAGE_FILE = "message.json"
export const PICTURES_DIR = "pictures"

export const MAX_PICTURES = 10
export const MAX_PICTURE_BYTES = 20 * 1024 * 1024
export const MAX_TEXT_CHARS = 20_000

/** The pictures a message takes. A phone gives a HEIC photo as JPEG when a page asks for these. */
export const PICTURE_TYPES = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
} as const
export type PictureType = keyof typeof PICTURE_TYPES

export interface MessagePicture {
  /** Relative to the take's folder: `pictures/1.png`. */
  path: string
  type: PictureType
  bytes: number
  sha256: string
  /** What the person's device called it. */
  name?: string
}

export interface MessageVoice {
  /** The recording, relative to the take's folder. Its words are the take's transcription. */
  recording: string
}

export interface CompanionMessagePayload {
  episode: string
  take: string
  voice: MessageVoice | null
  text: string
  pictures: MessagePicture[]
}

export interface CompanionMessage {
  id: string
  schema_version: typeof COMPANION_MESSAGE_SCHEMA_VERSION
  event_type: typeof COMPANION_MESSAGE_EVENT
  source: { kind: string; system: string; instance?: string }
  subject: { kind: "take"; id: string }
  actor?: { kind: string; id: string }
  occurred_at: string
  observed_at: string
  correlation_id: string
  idempotency_key: string
  privacy: { classification: "private"; content_included: true }
  payload: CompanionMessagePayload
}

export interface MessageInput {
  episode: string
  take: string
  voice?: MessageVoice | null
  text?: string
  pictures?: MessagePicture[]
  source: { kind: string; system: string; instance?: string }
  actor?: { kind: string; id: string }
  occurredAt?: string
  observedAt?: string
}

/** The event of one message. The same take gives the same `idempotency_key`, so a reader counts it once. */
export function companionMessage(input: MessageInput): CompanionMessage {
  const observed = input.observedAt ?? new Date().toISOString()
  return {
    id: `cmsg:${Date.parse(observed)}:${input.take}`,
    schema_version: COMPANION_MESSAGE_SCHEMA_VERSION,
    event_type: COMPANION_MESSAGE_EVENT,
    source: input.source,
    subject: { kind: "take", id: `take:${input.take}` },
    ...(input.actor ? { actor: input.actor } : {}),
    occurred_at: input.occurredAt ?? observed,
    observed_at: observed,
    correlation_id: `episode:${input.episode}`,
    idempotency_key: `${COMPANION_MESSAGE_EVENT}:${input.episode}:${input.take}`,
    privacy: { classification: "private", content_included: true },
    payload: {
      episode: input.episode,
      take: input.take,
      voice: input.voice ?? null,
      text: cleanText(input.text),
      pictures: input.pictures ?? [],
    },
  }
}

export function cleanText(value: unknown): string {
  return typeof value === "string" ? value.replace(/\r\n?/g, "\n").trim().slice(0, MAX_TEXT_CHARS) : ""
}

const PICTURE_PATH = /^pictures\/\d{1,2}\.(png|jpg|webp|gif)$/

/** Read a stored message, or null for anything else. A picture whose path leaves the folder is dropped. */
export function readCompanionMessage(value: unknown): CompanionMessage | null {
  const message = value as CompanionMessage | null
  const payload = message?.payload
  if (!message || message.event_type !== COMPANION_MESSAGE_EVENT || !payload || typeof payload !== "object") return null
  const pictures = Array.isArray(payload.pictures) ? payload.pictures : []
  return {
    ...message,
    payload: {
      ...payload,
      text: cleanText(payload.text),
      pictures: pictures.filter((p) => p && typeof p.path === "string" && PICTURE_PATH.test(p.path) && p.type in PICTURE_TYPES),
    },
  }
}

/** What a picture is, read from its first bytes: a name or a header can say anything. */
export function pictureType(bytes: Uint8Array): PictureType | null {
  const at = (offset: number, ...expected: number[]) => expected.every((byte, index) => bytes[offset + index] === byte)
  if (at(0, 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return "image/png"
  if (at(0, 0xff, 0xd8, 0xff)) return "image/jpeg"
  if (at(0, 0x47, 0x49, 0x46, 0x38)) return "image/gif"
  if (at(0, 0x52, 0x49, 0x46, 0x46) && at(8, 0x57, 0x45, 0x42, 0x50)) return "image/webp"
  return null
}

/** "2 pictures and typed words", for a line that says what went with a recording. "" for voice alone. */
export function sayExtras(extras: { text?: string; pictures?: readonly unknown[] } | number, text = false): string {
  const count = typeof extras === "number" ? extras : extras.pictures?.length ?? 0
  const words = typeof extras === "number" ? text : !!extras.text
  const said = count ? `${count} picture${count === 1 ? "" : "s"}` : ""
  return [said, words ? "typed words" : ""].filter(Boolean).join(" and ")
}
