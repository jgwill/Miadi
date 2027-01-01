/**
 * A message a person sends to a companion: their recorded voice, the words they typed and the
 * pictures they attached, as one event (jgwill/Miadi, Episode 587, take 261216055129).
 *
 * 0.2.0 says which room, which companion and which session, and what the recording is for (W5 of
 * `rispecs/orpheus-episode-companion/05-where-the-companion-runs.spec.md` in
 * jgwill/miadi-orchestration-kit). 0.3.0 may hold no recording: the person wrote, and `voice` is then
 * absent. It also names the sound files they sent, each with its own words. A message of 0.1.0 or
 * 0.2.0 reads as one of 0.3.0.
 *
 * This module is browser-safe and holds no path, URL or token. `./node` keeps a message until its
 * recording is sent, `./extras` is the small control a page shows.
 */

export const COMPANION_MESSAGE_EVENT = "companion.message.sent"
/** The envelope's version. It follows the fields of `MiadiEventEnvelope` 0.1.0. */
export const COMPANION_MESSAGE_SCHEMA_VERSION = "0.3.0"
/** The versions `readCompanionMessage` reads. */
export type CompanionMessageSchemaVersion = "0.1.0" | "0.2.0" | typeof COMPANION_MESSAGE_SCHEMA_VERSION

/** The file that holds the message in its take's folder, and the folders of its pictures and its sound files. */
export const MESSAGE_FILE = "message.json"
export const PICTURES_DIR = "pictures"
export const SOUNDS_DIR = "sounds"

export const MAX_PICTURES = 10
export const MAX_PICTURE_BYTES = 20 * 1024 * 1024
export const MAX_SOUNDS = 3
export const MAX_SOUND_BYTES = 100 * 1024 * 1024
export const MAX_TEXT_CHARS = 20_000

/** The pictures a message takes. A phone gives a HEIC photo as JPEG when a page asks for these. */
export const PICTURE_TYPES = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
} as const
export type PictureType = keyof typeof PICTURE_TYPES

/** The sound files a message takes, by the container their bytes show. A MIDI file is among them: it holds notes, and no sound to transcribe. */
export const SOUND_TYPES = {
  "audio/mp4": "m4a",
  "audio/mpeg": "mp3",
  "audio/wav": "wav",
  "audio/ogg": "ogg",
  "audio/webm": "webm",
  "audio/midi": "mid",
} as const
export type SoundType = keyof typeof SOUND_TYPES

export interface MessagePicture {
  /** Relative to the take's folder: `pictures/1.png`. */
  path: string
  type: PictureType
  bytes: number
  sha256: string
  /** What the person's device called it. */
  name?: string
}

export interface MessageTranscript {
  /** The transcription's file, relative to the take's folder. */
  path: string
  sha256: string
  /** The language of the words in that file, as the transcriber names it: `en`, `fr`. */
  language: string
}

export interface MessageVoice {
  /** The recording, relative to the take's folder. Its words are the take's transcription. */
  recording: string
  /** The transcription, once there is one. */
  transcript?: MessageTranscript
  /** Present when the person did not record it on the page: a sound file they sent as if they had just said it. */
  file?: { name?: string }
}

/** A sound file sent with a message. Its words are its own, never the person's. */
export interface MessageSound {
  /** Relative to the take's folder: `sounds/1.m4a`. The file as the person gave it, the same bytes. */
  path: string
  type: SoundType
  bytes: number
  sha256: string
  /** What the person's device called it. */
  name?: string
  seconds?: number
  /** What is heard in it, once it is written down. */
  transcript?: MessageTranscript
  /** Why its words are not written down. Absent when they are, and when nobody tried. */
  transcript_error?: string
}

/**
 * Where the conversation is. Each name is one folder, under the chronicle's root for an episode and
 * under the studio's root for a composition, so none of them leaves its root.
 */
export type MessageRoom =
  /** `ceremony` is absent for a recording kept in the episode's `captures/`, as before 0.2.0. */
  | { kind: "episode"; episode: string; ceremony?: string }
  | { kind: "composition"; shelf: string; slug: string }

export interface MessageCompanion {
  /** The companion: `mia`, `orpheus`. */
  id: string
  /** The conversation's folder, `<yymmddHHMM>-<companion>`. */
  conversation: string
  /** The seat's session that hears it. Absent when the message starts the companion. */
  session?: string
}

/** `message`: the companion reads the words and answers. `material`: a recording to store and measure. */
export type MessagePurpose = "message" | "material"
export const MESSAGE_PURPOSES: readonly MessagePurpose[] = ["message", "material"]

export interface CompanionMessagePayload {
  /** The episode's folder, where 0.1.0 put it, for a message in an episode. Absent in a composition. */
  episode?: string
  take: string
  room: MessageRoom
  /** Absent when the host did not name one, and in every message of 0.1.0. */
  companion?: MessageCompanion
  purpose: MessagePurpose
  /** Absent when nothing was recorded: the person wrote. */
  voice?: MessageVoice
  text: string
  pictures: MessagePicture[]
  sounds: MessageSound[]
}

export interface CompanionMessage {
  id: string
  schema_version: CompanionMessageSchemaVersion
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
  /** The episode's folder: the same as `room: { kind: "episode", episode }`. */
  episode?: string
  room?: MessageRoom
  take: string
  companion?: MessageCompanion
  /** `message` when absent. */
  purpose?: MessagePurpose
  voice?: MessageVoice | null
  text?: string
  pictures?: MessagePicture[]
  sounds?: MessageSound[]
  source: { kind: string; system: string; instance?: string }
  actor?: { kind: string; id: string }
  occurredAt?: string
  observedAt?: string
}

/** A name that is one folder: it starts with a letter or a digit, so it is never `.`, `..` or hidden. */
export const FOLDER_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]{0,199}$/
const COMPANION_ID = /^[a-z0-9][a-z0-9-]{0,63}$/
const SESSION = /^[^\u0000-\u001f\u007f]{1,200}$/

const isFolder = (value: unknown): value is string => typeof value === "string" && FOLDER_NAME.test(value)

/** The room as given, or the reason it is refused. */
export function readRoom(value: unknown): MessageRoom | string {
  const room = value as Record<string, unknown> | null
  if (!room || typeof room !== "object") return "a message names its room"
  if (room.kind === "episode") {
    if (!isFolder(room.episode)) return "an episode is named by its folder"
    if (room.ceremony !== undefined && !isFolder(room.ceremony)) return "a ceremony is named by its folder"
    return { kind: "episode", episode: room.episode, ...(room.ceremony !== undefined ? { ceremony: room.ceremony as string } : {}) }
  }
  if (room.kind === "composition") {
    if (!isFolder(room.shelf) || !isFolder(room.slug)) return "a composition is named by its shelf and its slug, one folder each"
    return { kind: "composition", shelf: room.shelf, slug: room.slug }
  }
  return "a room is an episode or a composition"
}

/** The companion as given, or the reason it is refused. */
export function readCompanion(value: unknown): MessageCompanion | string {
  const companion = value as Record<string, unknown> | null
  if (!companion || typeof companion !== "object") return "a companion is { id, conversation, session }"
  if (typeof companion.id !== "string" || !COMPANION_ID.test(companion.id)) return "a companion's id is lowercase letters, digits and dashes"
  if (!isFolder(companion.conversation)) return "a conversation is named by its folder"
  if (companion.session !== undefined && (typeof companion.session !== "string" || !SESSION.test(companion.session))) return "a session is a line of at most 200 characters"
  return { id: companion.id, conversation: companion.conversation, ...(companion.session !== undefined ? { session: companion.session as string } : {}) }
}

/**
 * Where a message is counted once. An episode's message without a ceremony or a conversation keeps
 * the key 0.1.0 gave it. A conversation is in the key, so two of them in one room never share a take.
 */
export function messageKey(room: MessageRoom, take: string, conversation?: string): string {
  const place = room.kind === "episode"
    ? room.ceremony ? `${room.episode}/${room.ceremony}` : room.episode
    : `composition:${room.shelf}/${room.slug}`
  return [COMPANION_MESSAGE_EVENT, place, ...(conversation ? [conversation] : []), take].join(":")
}

const correlation = (room: MessageRoom) => room.kind === "episode" ? `episode:${room.episode}` : `composition:${room.shelf}/${room.slug}`

/**
 * The event of one message. The same message gives the same `idempotency_key`, so a reader counts it
 * once. Throws a TypeError for a room, a companion or a purpose it cannot place.
 */
export function companionMessage(input: MessageInput): CompanionMessage {
  const observed = input.observedAt ?? new Date().toISOString()
  const room = readRoom(input.room ?? (input.episode !== undefined ? { kind: "episode", episode: input.episode } : null))
  if (typeof room === "string") throw new TypeError(room)
  if (input.episode !== undefined && (room.kind !== "episode" || room.episode !== input.episode)) throw new TypeError("`episode` and `room` name two places")
  const companion = input.companion === undefined ? undefined : readCompanion(input.companion)
  if (typeof companion === "string") throw new TypeError(companion)
  const purpose = input.purpose ?? "message"
  if (!MESSAGE_PURPOSES.includes(purpose)) throw new TypeError("a message's purpose is message or material")
  return {
    id: `cmsg:${Date.parse(observed)}:${input.take}`,
    schema_version: COMPANION_MESSAGE_SCHEMA_VERSION,
    event_type: COMPANION_MESSAGE_EVENT,
    source: input.source,
    subject: { kind: "take", id: `take:${input.take}` },
    ...(input.actor ? { actor: input.actor } : {}),
    occurred_at: input.occurredAt ?? observed,
    observed_at: observed,
    correlation_id: correlation(room),
    idempotency_key: messageKey(room, input.take, companion?.conversation),
    privacy: { classification: "private", content_included: true },
    payload: {
      ...(room.kind === "episode" ? { episode: room.episode } : {}),
      take: input.take,
      room,
      ...(companion ? { companion } : {}),
      purpose,
      ...(input.voice ? { voice: input.voice } : {}),
      text: cleanText(input.text),
      pictures: input.pictures ?? [],
      sounds: input.sounds ?? [],
    },
  }
}

export function cleanText(value: unknown): string {
  return typeof value === "string" ? value.replace(/\r\n?/g, "\n").trim().slice(0, MAX_TEXT_CHARS) : ""
}

const PICTURE_PATH = /^pictures\/\d{1,2}\.(png|jpg|webp|gif)$/
const SOUND_PATH = /^sounds\/\d{1,2}\.(m4a|mp3|wav|ogg|webm|mid)$/
/** A file of the take's folder, or of a folder inside it: no segment is `.`, `..` or hidden. */
const TAKE_FILE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,199}(\/[A-Za-z0-9][A-Za-z0-9._-]{0,199})*$/
const SHA256 = /^[0-9a-f]{64}$/
const LANGUAGE = /^[A-Za-z]{2,8}(-[A-Za-z0-9]{1,8})*$/

function readTranscript(value: unknown): MessageTranscript | null {
  const t = value as Record<string, unknown> | null | undefined
  return t && typeof t === "object" && typeof t.path === "string" && TAKE_FILE.test(t.path)
    && typeof t.sha256 === "string" && SHA256.test(t.sha256) && typeof t.language === "string" && LANGUAGE.test(t.language)
    ? { path: t.path, sha256: t.sha256, language: t.language } : null
}

function readVoice(value: unknown): MessageVoice | null {
  const voice = value as Record<string, unknown> | null
  if (!voice || typeof voice !== "object" || typeof voice.recording !== "string") return null
  const transcript = readTranscript(voice.transcript)
  const { transcript: _transcript, ...rest } = voice
  return { ...(rest as unknown as MessageVoice), ...(transcript ? { transcript } : {}) }
}

function readSounds(value: unknown): MessageSound[] {
  return (Array.isArray(value) ? value as MessageSound[] : [])
    .filter((sound) => sound && typeof sound.path === "string" && SOUND_PATH.test(sound.path) && sound.type in SOUND_TYPES)
    .map(({ transcript: given, ...sound }) => {
      const transcript = readTranscript(given)
      return { ...sound, ...(transcript ? { transcript } : {}) }
    })
}

/**
 * Read a stored message of 0.1.0, 0.2.0 or 0.3.0 in the shape of 0.3.0, or null for anything else. A
 * message of 0.1.0 is in its episode, with no ceremony and no companion, for the purpose `message`. A
 * room, a companion or a purpose that cannot be placed makes it null. A picture, a sound file or a
 * transcription whose path leaves the take's folder is dropped.
 */
export function readCompanionMessage(value: unknown): CompanionMessage | null {
  const message = value as CompanionMessage | null
  const payload = message?.payload as (CompanionMessagePayload & Record<string, unknown>) | undefined
  if (!message || message.event_type !== COMPANION_MESSAGE_EVENT || !payload || typeof payload !== "object") return null
  const room = readRoom(payload.room ?? (typeof payload.episode === "string" ? { kind: "episode", episode: payload.episode } : null))
  if (typeof room === "string") return null
  if (room.kind === "episode" ? payload.episode !== undefined && payload.episode !== room.episode : payload.episode !== undefined) return null
  const companion = payload.companion === undefined ? undefined : readCompanion(payload.companion)
  if (typeof companion === "string") return null
  const purpose = payload.purpose ?? "message"
  if (!MESSAGE_PURPOSES.includes(purpose)) return null
  const pictures = Array.isArray(payload.pictures) ? payload.pictures : []
  const { episode: _episode, room: _room, companion: _companion, purpose: _purpose, voice: given, ...rest } = payload
  const voice = readVoice(given)
  return {
    ...message,
    payload: {
      ...(room.kind === "episode" ? { episode: room.episode } : {}),
      ...rest,
      room,
      ...(companion ? { companion } : {}),
      purpose,
      ...(voice ? { voice } : {}),
      text: cleanText(payload.text),
      pictures: pictures.filter((p) => p && typeof p.path === "string" && PICTURE_PATH.test(p.path) && p.type in PICTURE_TYPES),
      sounds: readSounds(payload.sounds),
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

/**
 * What a sound file is, read from its first 16 bytes. An MPEG-4 file is told from a HEIC photo by its brand. A file of
 * one of these containers may still hold no sound: the host that keeps it finds out.
 */
export function soundType(bytes: Uint8Array): SoundType | null {
  const word = (offset: number, length = 4) => String.fromCharCode(...bytes.subarray(offset, offset + length))
  if (word(4) === "ftyp" && /^(M4A|M4B|mp4|mp7|isom|iso\d|dash|MSNV|3gp|avc1|F4A)/.test(word(8))) return "audio/mp4"
  if (word(0) === "RIFF" && word(8) === "WAVE") return "audio/wav"
  if (word(0) === "OggS") return "audio/ogg"
  if (word(0) === "MThd") return "audio/midi"
  if (bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3) return "audio/webm"
  // An ID3 tag, or a frame of MPEG audio of layer III.
  if (word(0, 3) === "ID3" || (bytes[0] === 0xff && (bytes[1]! & 0xe6) === 0xe2)) return "audio/mpeg"
  return null
}

const isMidi = (sound: unknown) => (sound as { type?: unknown } | null)?.type === "audio/midi"

/** "2 pictures, 1 sound file, 1 MIDI file and typed words", for a line that says what went with a recording. "" for voice alone. */
export function sayExtras(extras: { text?: string; pictures?: readonly unknown[]; sounds?: readonly unknown[] } | number, text = false): string {
  const { pictures, all, words } = typeof extras === "number" ? { pictures: extras, all: [], words: text }
    : { pictures: extras.pictures?.length ?? 0, all: extras.sounds ?? [], words: !!extras.text }
  const midi = all.filter(isMidi).length, sounds = all.length - midi
  const said = [
    pictures ? `${pictures} picture${pictures === 1 ? "" : "s"}` : "",
    sounds ? `${sounds} sound file${sounds === 1 ? "" : "s"}` : "",
    midi ? `${midi} MIDI file${midi === 1 ? "" : "s"}` : "",
    words ? "typed words" : "",
  ].filter(Boolean)
  return said.length > 1 ? `${said.slice(0, -1).join(", ")} and ${said.at(-1)}` : said.join("")
}
