/**
 * Add one open item to an episode's attention.json (jgwill/Miadi#868, K7d): what a person said
 * where the episode has no talking circle to say it in. The file is the one the answer door writes
 * (app/api/chronicle/attention), so it takes the same lock and the same atomic rename, and the room
 * shows the item in its Attention card. Server only.
 */

import { open, readFile, rename, rm, stat, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { ATTENTION_FILE, parseAttentionStore, serializeAttentionStore, type AttentionItem } from "@miadi/episodic-memory-schema"

export const SAY_MAX_CHARS = 2000

export class AttentionAddError extends Error {
  readonly code: "invalid_question" | "busy" | "malformed_store"

  constructor(code: "invalid_question" | "busy" | "malformed_store", message: string) {
    super(message)
    this.code = code
  }
}

export interface AddAttentionInput {
  /** What needs a person. Whitespace is folded to one line, as the schema asks of a question. */
  question: string
  /** Where the full record lives: the addresses the person's words were about. */
  depth?: string[]
  now?: Date
}

/** Append one open item, creating attention.json when the episode has none. Returns the item as written. */
export async function addAttentionItem(episodeDir: string, input: AddAttentionInput): Promise<AttentionItem> {
  const question = input.question.replace(/\s+/g, " ").trim()
  if (!question) throw new AttentionAddError("invalid_question", "question is required: what needs a person")
  if (question.length > SAY_MAX_CHARS) throw new AttentionAddError("invalid_question", `question exceeds ${SAY_MAX_CHARS} characters`)

  const now = input.now ?? new Date()
  const file = join(episodeDir, ATTENTION_FILE)
  const lockFile = `${file}.lock`
  let lock: Awaited<ReturnType<typeof open>>
  try {
    lock = await open(lockFile, "wx")
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "EEXIST") throw new AttentionAddError("busy", `${ATTENTION_FILE} is being updated; retry`)
    throw error
  }

  try {
    let raw: string | null = null
    let mode = 0o644
    try {
      const fileStat = await stat(file)
      if (!fileStat.isFile()) throw new AttentionAddError("malformed_store", `${file} is not a file`)
      mode = fileStat.mode
      raw = await readFile(file, "utf8")
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error
    }

    // A malformed store is never overwritten: the person's words would be lost with it.
    const parsed = raw === null ? { items: [] as AttentionItem[], parseError: undefined } : parseAttentionStore(raw)
    if (parsed.parseError) throw new AttentionAddError("malformed_store", `${ATTENTION_FILE} is malformed: ${parsed.parseError}`)

    const stamp = now.toISOString().slice(2, 10).replace(/-/g, "")
    let id = ""
    do {
      id = `say-${stamp}-${Math.random().toString(36).slice(2, 6)}`
    } while (parsed.items.some((i) => i.id === id))

    const depth = input.depth?.filter((d) => d.trim()).slice(0, 12)
    const item: AttentionItem = {
      id,
      question,
      asked: now.toISOString().slice(0, 10),
      state: "open",
      ...(depth?.length ? { depth } : {}),
    }
    const items = [...parsed.items, item]
    const tmp = `${file}.tmp-${process.pid}-${now.getTime()}`
    try {
      await writeFile(tmp, serializeAttentionStore(items), { encoding: "utf8", mode })
      await rename(tmp, file)
    } catch (error) {
      await rm(tmp, { force: true })
      throw error
    }
    return item
  } finally {
    await lock.close()
    await rm(lockFile, { force: true })
  }
}
