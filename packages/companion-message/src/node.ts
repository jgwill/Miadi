/**
 * The typed words and the pictures of a message, kept on the host from the moment the person adds
 * them until the recording they belong to is stored. A page that closes or reloads finds them again.
 *
 * `MessageDrafts` is the store. `messageHandler` answers a page's requests for it with the web's own
 * Request and Response, so a Next route and a plain node server mount the same one.
 */
import { createHash } from "node:crypto"
import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs"
import { basename, dirname, join } from "node:path"
import {
  COMPANION_MESSAGE_SCHEMA_VERSION, MAX_PICTURES, MAX_PICTURE_BYTES, MAX_TEXT_CHARS, MESSAGE_FILE, PICTURES_DIR, PICTURE_TYPES, cleanText, companionMessage,
  pictureType, readCompanionMessage, type CompanionMessage, type MessageInput, type MessagePicture, type PictureType,
} from "./index.js"

export const DRAFT_ID = /^[A-Za-z0-9-]{8,64}$/

export class MessageRefusal extends Error {
  constructor(readonly status: number, message: string) {
    super(message)
  }
}

export interface DraftPicture {
  id: string
  file: string
  type: PictureType
  bytes: number
  sha256: string
  name?: string
}

export interface MessageDraft {
  id: string
  text: string
  pictures: DraftPicture[]
  /** How many pictures were ever added, so a removed one never gives its number to another. */
  added: number
  updatedAt: string
  /** The takes it went with. It stays for a recording sent again, until `sweep`. */
  sentWith?: string[]
}

export class MessageDrafts {
  constructor(readonly root: string) {}

  private folder(id: string): string {
    if (!DRAFT_ID.test(id)) throw new MessageRefusal(400, "a message id is 8 to 64 letters, digits or dashes")
    return join(this.root, id)
  }

  read(id: string): MessageDraft {
    const folder = this.folder(id)
    try {
      return JSON.parse(readFileSync(join(folder, "draft.json"), "utf8")) as MessageDraft
    } catch {
      return { id, text: "", pictures: [], added: 0, updatedAt: "" }
    }
  }

  private write(draft: MessageDraft): MessageDraft {
    const folder = this.folder(draft.id)
    mkdirSync(folder, { recursive: true, mode: 0o700 })
    const next = { ...draft, updatedAt: new Date().toISOString() }
    const part = join(folder, "draft.json.part")
    writeFileSync(part, `${JSON.stringify(next, null, 2)}\n`, { mode: 0o600 })
    renameSync(part, join(folder, "draft.json"))
    return next
  }

  setText(id: string, text: unknown): MessageDraft {
    if (typeof text !== "string") throw new MessageRefusal(400, "the words are a string")
    if (text.length > MAX_TEXT_CHARS) throw new MessageRefusal(413, `typed words are limited to ${MAX_TEXT_CHARS} characters`)
    return this.write({ ...this.read(id), text })
  }

  addPicture(id: string, bytes: Uint8Array, name = ""): DraftPicture {
    const draft = this.read(id)
    if (draft.pictures.length >= MAX_PICTURES) throw new MessageRefusal(409, `a message takes ${MAX_PICTURES} pictures`)
    if (!bytes.length) throw new MessageRefusal(400, "the picture arrived empty")
    if (bytes.length > MAX_PICTURE_BYTES) throw new MessageRefusal(413, `a picture is limited to ${MAX_PICTURE_BYTES / 1024 / 1024} MB`)
    const type = pictureType(bytes)
    if (!type) throw new MessageRefusal(415, "a message takes PNG, JPEG, WebP and GIF pictures")
    const sha256 = createHash("sha256").update(bytes).digest("hex")
    // A page that never got the answer sends the picture again: it is the same one.
    const same = draft.pictures.find((p) => p.sha256 === sha256)
    if (same) return same
    const number = String(draft.added + 1)
    const shown = basename(String(name)).replace(/[\u0000-\u001f]/g, "").slice(0, 120)
    const picture: DraftPicture = {
      id: number, file: `${number}.${PICTURE_TYPES[type]}`, type, bytes: bytes.length,
      sha256, ...(shown ? { name: shown } : {}),
    }
    const folder = this.folder(id)
    mkdirSync(folder, { recursive: true, mode: 0o700 })
    writeFileSync(join(folder, picture.file), bytes, { mode: 0o600 })
    this.write({ ...draft, pictures: [...draft.pictures, picture], added: draft.added + 1 })
    return picture
  }

  removePicture(id: string, picture: string): MessageDraft {
    const draft = this.read(id)
    const found = draft.pictures.find((p) => p.id === picture)
    if (!found) return draft
    rmSync(join(this.folder(id), found.file), { force: true })
    return this.write({ ...draft, pictures: draft.pictures.filter((p) => p !== found) })
  }

  picture(id: string, picture: string): { type: PictureType; path: string } | null {
    const found = this.read(id).pictures.find((p) => p.id === picture)
    const path = found ? join(this.folder(id), found.file) : ""
    return found && existsSync(path) ? { type: found.type, path } : null
  }

  /**
   * Write the message of a stored take into the take's folder: its pictures, then `message.json`.
   * Without a draft, or with an empty one, it is the message of a voice alone. A room, a companion or
   * a purpose that cannot be placed is refused with 400 before anything is written.
   */
  store(takeFolder: string, input: Omit<MessageInput, "text" | "pictures"> & { draft?: string }): CompanionMessage {
    const { draft: _draft, ...rest } = input
    try { companionMessage(rest) } catch (error) { throw new MessageRefusal(400, error instanceof Error ? error.message : String(error)) }
    const draft = input.draft ? this.read(input.draft) : null
    const pictures: MessagePicture[] = []
    for (const held of draft?.pictures ?? []) {
      const from = join(this.folder(draft!.id), held.file)
      if (!existsSync(from)) continue
      const path = `${PICTURES_DIR}/${pictures.length + 1}.${PICTURE_TYPES[held.type]}`
      mkdirSync(join(takeFolder, PICTURES_DIR), { recursive: true })
      // Written, not copied: a copy keeps the draft's 0600, and the take's folder decides who reads a take.
      writeFileSync(join(takeFolder, path), readFileSync(from))
      pictures.push({ path, type: held.type, bytes: held.bytes, sha256: held.sha256, ...(held.name ? { name: held.name } : {}) })
    }
    const message = companionMessage({ ...rest, text: cleanText(draft?.text), pictures })
    writeFileSync(join(takeFolder, MESSAGE_FILE), `${JSON.stringify(message, null, 2)}\n`)
    if (draft?.updatedAt) this.write({ ...draft, sentWith: [...new Set([...(draft.sentWith ?? []), input.take])] })
    return message
  }

  /** Delete the drafts nobody touched for this long. */
  sweep(olderThanMs: number, now = Date.now()): number {
    let names: string[] = []
    try { names = readdirSync(this.root).filter((name) => DRAFT_ID.test(name)) } catch { return 0 }
    let gone = 0
    for (const name of names) {
      const folder = join(this.root, name)
      const at = Date.parse(this.read(name).updatedAt) || statSync(folder).mtimeMs
      if (now - at > olderThanMs) { rmSync(folder, { recursive: true, force: true }); gone += 1 }
    }
    return gone
  }
}

/** The message stored with a take, or null when it has none. */
export function readTakeMessage(takeFolder: string): CompanionMessage | null {
  try {
    return readCompanionMessage(JSON.parse(readFileSync(join(takeFolder, MESSAGE_FILE), "utf8")))
  } catch {
    return null
  }
}

/**
 * Name the transcription in a stored message, once it is in the take's folder: its path there, the
 * sha256 of what it holds now, and the language of its words. A host often has the words only after the
 * message was written. `message.json` is replaced in one step, so a reader finds the message before or
 * after, never half of it, and the key stays the same. Null when the take has no message with a recording.
 */
export function addTranscript(takeFolder: string, transcript: { path: string; language: string }): CompanionMessage | null {
  const message = readTakeMessage(takeFolder)
  if (!message?.payload.voice) return null
  const named = (sha256: string) => readCompanionMessage({
    ...message, schema_version: COMPANION_MESSAGE_SCHEMA_VERSION,
    payload: { ...message.payload, voice: { ...message.payload.voice, transcript: { ...transcript, sha256 } } },
  })
  // Read once with any sha256: a path that leaves the folder, or no language, is dropped by the reader.
  if (!named("0".repeat(64))?.payload.voice?.transcript) throw new MessageRefusal(400, "a transcription is { path, language }, its path in the take's folder")
  let bytes: Buffer
  try { bytes = readFileSync(join(takeFolder, transcript.path)) } catch { throw new MessageRefusal(404, "the transcription is not in the take's folder") }
  const next = named(createHash("sha256").update(bytes).digest("hex"))!
  const part = join(takeFolder, `.${MESSAGE_FILE}.part`)
  writeFileSync(part, `${JSON.stringify(next, null, 2)}\n`)
  renameSync(part, join(takeFolder, MESSAGE_FILE))
  return next
}

/** Announce a message: one line of a JSONL file that any reader on the host can follow. */
export function announceMessage(file: string, message: CompanionMessage): void {
  mkdirSync(dirname(file), { recursive: true, mode: 0o700 })
  appendFileSync(file, `${JSON.stringify(message)}\n`, { mode: 0o600 })
}

/** One picture of a stored take, by its file name, for a page that shows the conversation. */
export function takePicture(takeFolder: string, file: string): { type: PictureType; path: string } | null {
  const found = readTakeMessage(takeFolder)?.payload.pictures.find((p) => p.path === `${PICTURES_DIR}/${file}`)
  const path = found ? join(takeFolder, found.path) : ""
  return found && existsSync(path) ? { type: found.type, path } : null
}

/** Read a body up to its limit, and stop there: a header can say less than what follows it. */
async function readUpTo(request: Request, limit: number, refusal: string): Promise<Uint8Array> {
  const pieces: Uint8Array[] = []
  let size = 0
  const reader = request.body?.getReader()
  while (reader) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.length
    if (size > limit) { await reader.cancel().catch(() => {}); throw new MessageRefusal(413, refusal) }
    pieces.push(value)
  }
  return new Uint8Array(Buffer.concat(pieces))
}

const answer = (status: number, body: unknown) => new Response(JSON.stringify(body), {
  status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
})
export const pictureHeaders = (type: PictureType): Record<string, string> => ({
  "content-type": type, "cache-control": "private, max-age=3600", "x-content-type-options": "nosniff", "content-security-policy": "default-src 'none'",
})

/**
 * Answer a page's request under `basePath`, or null when the request is for something else:
 *
 *   GET    <base>/<id>                  what the message holds
 *   POST   <base>/<id>/text             { text }
 *   POST   <base>/<id>/pictures?name=   the picture's bytes
 *   GET    <base>/<id>/pictures/<n>     one picture
 *   DELETE <base>/<id>/pictures/<n>
 *
 * Who may write is the host's own gate, asked before this.
 */
export function messageHandler({ drafts, basePath }: { drafts: MessageDrafts; basePath: string }) {
  const base = basePath.replace(/\/$/, "")
  const shown = (draft: MessageDraft) => ({ id: draft.id, text: draft.text, pictures: draft.pictures.map(({ file: _file, sha256: _sha, ...picture }) => picture) })
  return async (request: Request): Promise<Response | null> => {
    const url = new URL(request.url)
    if (!url.pathname.startsWith(`${base}/`)) return null
    const [id = "", what, number, ...more] = url.pathname.slice(base.length + 1).split("/")
    try {
      if (!more.length && !what && request.method === "GET") return answer(200, { success: true, message: shown(drafts.read(id)) })
      if (what === "text" && !number && request.method === "POST") {
        const raw = await readUpTo(request, MAX_TEXT_CHARS * 8, `typed words are limited to ${MAX_TEXT_CHARS} characters`)
        let text: unknown
        try { text = (JSON.parse(Buffer.from(raw).toString("utf8")) as { text?: unknown }).text } catch { throw new MessageRefusal(400, "the words arrive as JSON: { text }") }
        return answer(200, { success: true, message: shown(drafts.setText(id, text)) })
      }
      if (what === "pictures" && !number && request.method === "POST") {
        const bytes = await readUpTo(request, MAX_PICTURE_BYTES, `a picture is limited to ${MAX_PICTURE_BYTES / 1024 / 1024} MB`)
        const { file: _file, sha256: _sha, ...picture } = drafts.addPicture(id, bytes, url.searchParams.get("name") ?? "")
        return answer(200, { success: true, picture })
      }
      if (what === "pictures" && number && !more.length) {
        if (request.method === "DELETE") return answer(200, { success: true, message: shown(drafts.removePicture(id, number)) })
        const found = request.method === "GET" ? drafts.picture(id, number) : null
        if (found) return new Response(new Uint8Array(readFileSync(found.path)), { status: 200, headers: pictureHeaders(found.type) })
      }
      throw new MessageRefusal(404, "no such message route")
    } catch (error) {
      const status = error instanceof MessageRefusal ? error.status : 500
      return answer(status, { success: false, error: error instanceof Error ? error.message : String(error) })
    }
  }
}
