/**
 * The read/write half of Chronicle ATTENTION.
 *
 * `attention.json` remains authoritative. This module gives the CLI, app API,
 * and MCP one transaction for answering an item: resolve the episode, refuse
 * malformed or stale state, atomically write the answer, project that exact
 * item to the Chronicle wheel, and leave a truthful receipt. The wheel leg is
 * fail-open by design; a human answer is never rolled back because projection
 * is temporarily unavailable.
 *
 * Ref: jgwill/Miadi#631
 */

import {
  ATTENTION_FILE,
  parseAttentionStore,
  serializeAttentionStore,
  type AttentionItem,
} from "@miadi/episodic-memory-schema"
import { open, readFile, readdir, rename, rm, stat, writeFile } from "node:fs/promises"
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from "node:path"
import { resolveEpisode } from "./episode.js"
import {
  attentionNodeId,
  syncEpisodeAttention,
  type AttentionNodeOutcome,
  type RegisterAttentionNodeOptions,
} from "./attention-node.js"

export { ATTENTION_FILE }

export const ATTENTION_RECEIPT_FILE = ".mw-attention.json"
export const ATTENTION_MAX_BYTES = 200_000
export const ATTENTION_ANSWER_MAX_CHARS = 10_000

export type AttentionRegistration = "registered" | "pending" | "unregistered"

export interface AttentionContext {
  ref: string
  file: string
  fragment?: string
  exists: boolean
  excerpt?: string
  error?: string
}

export interface ChronicleAttentionItem extends AttentionItem {
  episode: string
  registration: AttentionRegistration
  context?: AttentionContext[]
}

export interface EpisodeAttention {
  episode: string
  items: ChronicleAttentionItem[]
  parseError?: string
}

export interface ReadAttentionOptions {
  includeContext?: boolean
}

export interface ListAttentionOptions extends ReadAttentionOptions {
  episode?: string
  state?: "open" | "answered" | "all"
}

export type AttentionServiceErrorCode =
  | "invalid_answer"
  | "store_not_found"
  | "malformed_store"
  | "item_not_found"
  | "already_answered"
  | "stale_state"
  | "busy"

export class AttentionServiceError extends Error {
  constructor(
    public readonly code: AttentionServiceErrorCode,
    message: string,
  ) {
    super(message)
    this.name = "AttentionServiceError"
  }
}

interface ReceiptShape {
  mw_url?: string
  synced_at?: string
  items?: Record<
    string,
    {
      node_id?: string
      state?: string
      verified?: boolean
      verified_at?: string
      error?: string
    }
  >
}

function isNodeError(error: unknown, code: string): boolean {
  return Boolean(error && typeof error === "object" && "code" in error && error.code === code)
}

async function readReceipt(
  episodeDir: string,
): Promise<{ receipt: ReceiptShape; mtimeMs: number } | null> {
  const file = join(episodeDir, ATTENTION_RECEIPT_FILE)
  try {
    const fileStat = await stat(file)
    if (!fileStat.isFile() || fileStat.size > ATTENTION_MAX_BYTES) return null
    return {
      receipt: JSON.parse(await readFile(file, "utf8")) as ReceiptShape,
      mtimeMs: fileStat.mtimeMs,
    }
  } catch {
    return null
  }
}

function registrationFor(
  item: AttentionItem,
  fileMtimeMs: number,
  receiptRead: { receipt: ReceiptShape; mtimeMs: number } | null,
): AttentionRegistration {
  if (!receiptRead) return "unregistered"
  const entry = receiptRead.receipt.items?.[item.id]
  if (!entry) return "unregistered"
  if (entry.state !== "registered" || !entry.verified) return "pending"
  if (fileMtimeMs > receiptRead.mtimeMs + 2000) return "pending"
  return "registered"
}

function splitDepthRef(ref: string): { file: string; fragment?: string } {
  const at = ref.indexOf("#")
  if (at < 0) return { file: ref }
  const fragment = ref.slice(at + 1).trim()
  return { file: ref.slice(0, at), fragment: fragment || undefined }
}

function normaliseAnchor(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/^#+\s*/, "")
    .replace(/["'`]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
}

function contextExcerpt(content: string, fragment?: string): string {
  const lines = content.split(/\r?\n/)
  if (!fragment) return lines.slice(0, 24).join("\n").slice(0, 6000)

  let decoded = fragment
  try {
    decoded = decodeURIComponent(fragment)
  } catch {
    // A literal fragment is still useful search text.
  }
  const wanted = normaliseAnchor(decoded)
  let found = lines.findIndex((line) => normaliseAnchor(line) === wanted)
  if (found < 0) {
    found = lines.findIndex((line) => normaliseAnchor(line).includes(wanted))
  }
  if (found < 0) {
    found = lines.findIndex((line) => line.toLowerCase().includes(decoded.toLowerCase()))
  }
  if (found < 0) return lines.slice(0, 24).join("\n").slice(0, 6000)

  return lines.slice(Math.max(0, found - 3), Math.min(lines.length, found + 18)).join("\n").slice(0, 6000)
}

/** Resolve one depth reference inside its episode. Never follows an escape. */
export async function readAttentionContext(
  episodeDir: string,
  ref: string,
): Promise<AttentionContext> {
  const parsed = splitDepthRef(ref)
  const filePart = parsed.file.trim()
  if (!filePart || isAbsolute(filePart)) {
    return { ref, file: filePart, fragment: parsed.fragment, exists: false, error: "depth path must be episode-relative" }
  }

  const target = resolve(episodeDir, filePart)
  if (leaves(episodeDir, target)) {
    return { ref, file: filePart, fragment: parsed.fragment, exists: false, error: "depth path leaves the episode" }
  }

  // Authors also cite by chronicle path — "<episode-folder>/<file>" — for this
  // episode and for another one. When the episode-relative reading finds
  // nothing, read it that way instead: inside the named episode, never above
  // it. A reference that already resolves is never reinterpreted.
  const cited = (await isFile(target)) ? null : await chronicleCitation(episodeDir, filePart)
  return readContextFile(ref, filePart, parsed.fragment, cited ?? target)
}

function leaves(base: string, target: string): boolean {
  const rel = relative(base, target)
  return rel === ".." || rel.startsWith(`..${sep}`) || isAbsolute(rel)
}

async function isFile(path: string): Promise<boolean> {
  try {
    return (await stat(path)).isFile()
  } catch {
    return false
  }
}

/**
 * "<episode-folder>/<path>" read inside that episode, or null. A dot-folder
 * at the chronicle root (.git, .mw) is never an episode and is never read.
 */
async function chronicleCitation(episodeDir: string, filePart: string): Promise<string | null> {
  const [head, ...rest] = filePart.split(/[\\/]/)
  if (!head || rest.length === 0 || head.startsWith(".")) return null
  const citedEpisode = head === basename(episodeDir) ? episodeDir : join(dirname(episodeDir), head)
  try {
    if (!(await stat(citedEpisode)).isDirectory()) return null
  } catch {
    return null
  }
  const target = resolve(citedEpisode, rest.join("/"))
  return leaves(citedEpisode, target) ? null : target
}

async function readContextFile(
  ref: string,
  filePart: string,
  fragment: string | undefined,
  target: string,
): Promise<AttentionContext> {
  try {
    const fileStat = await stat(target)
    if (!fileStat.isFile()) {
      return { ref, file: filePart, fragment: fragment, exists: false, error: "depth target is not a file" }
    }
    if (fileStat.size > ATTENTION_MAX_BYTES) {
      return { ref, file: filePart, fragment: fragment, exists: true, error: "depth target is too large to preview" }
    }
    const content = await readFile(target, "utf8")
    return {
      ref,
      file: filePart,
      fragment: fragment,
      exists: true,
      excerpt: contextExcerpt(content, fragment),
    }
  } catch (error) {
    if (isNodeError(error, "ENOENT")) {
      return { ref, file: filePart, fragment: fragment, exists: false, error: "depth target does not exist" }
    }
    return {
      ref,
      file: filePart,
      fragment: fragment,
      exists: false,
      error: error instanceof Error ? error.message : String(error),
    }
  }
}

/** Read one episode's store and its truthful wheel registration state. */
export async function readEpisodeAttention(
  chronicleRoot: string,
  episodeRef: string,
  options: ReadAttentionOptions = {},
): Promise<EpisodeAttention | null> {
  const episode = await resolveEpisode(chronicleRoot, episodeRef)
  const file = join(episode.dir, ATTENTION_FILE)
  let raw: string
  let fileMtimeMs: number
  try {
    const fileStat = await stat(file)
    if (!fileStat.isFile()) return null
    if (fileStat.size > ATTENTION_MAX_BYTES) {
      return { episode: episode.name, items: [], parseError: `${ATTENTION_FILE} exceeds ${ATTENTION_MAX_BYTES} bytes` }
    }
    fileMtimeMs = fileStat.mtimeMs
    raw = await readFile(file, "utf8")
  } catch (error) {
    if (isNodeError(error, "ENOENT")) return null
    throw error
  }

  const parsed = parseAttentionStore(raw)
  if (parsed.parseError) return { episode: episode.name, items: [], parseError: parsed.parseError }
  const receipt = await readReceipt(episode.dir)

  const items = await Promise.all(
    parsed.items.map(async (item): Promise<ChronicleAttentionItem> => ({
      ...item,
      episode: episode.name,
      registration: registrationFor(item, fileMtimeMs, receipt),
      context: options.includeContext && item.depth
        ? await Promise.all(item.depth.map((depth) => readAttentionContext(episode.dir, depth)))
        : undefined,
    })),
  )
  return { episode: episode.name, items }
}

/** List attention across the Chronicle, newest-asked first. */
export async function listChronicleAttention(
  chronicleRoot: string,
  options: ListAttentionOptions = {},
): Promise<ChronicleAttentionItem[]> {
  const state = options.state ?? "open"
  const episodes = options.episode
    ? [options.episode]
    : (await readdir(chronicleRoot, { withFileTypes: true }))
        .filter((entry) => entry.isDirectory() || entry.isSymbolicLink())
        .map((entry) => entry.name)

  const out: ChronicleAttentionItem[] = []
  for (const episode of episodes) {
    let attention: EpisodeAttention | null
    try {
      attention = await readEpisodeAttention(chronicleRoot, episode, options)
    } catch {
      continue
    }
    if (!attention || attention.parseError) continue
    for (const item of attention.items) {
      if (state === "all" || item.state === state) out.push(item)
    }
  }
  out.sort((a, b) => (b.asked ?? "").localeCompare(a.asked ?? ""))
  return out
}

/** Get one stable item identity, optionally with episode-local context. */
export async function getChronicleAttention(
  chronicleRoot: string,
  episodeRef: string,
  itemId: string,
  options: ReadAttentionOptions = {},
): Promise<ChronicleAttentionItem> {
  const attention = await readEpisodeAttention(chronicleRoot, episodeRef, options)
  if (!attention) {
    throw new AttentionServiceError("store_not_found", `episode ${episodeRef} has no ${ATTENTION_FILE}`)
  }
  if (attention.parseError) {
    throw new AttentionServiceError("malformed_store", `${ATTENTION_FILE} is malformed: ${attention.parseError}`)
  }
  const item = attention.items.find((candidate) => candidate.id === itemId)
  if (!item) {
    throw new AttentionServiceError("item_not_found", `attention item '${itemId}' was not found in ${attention.episode}`)
  }
  return item
}

export interface AnswerAttentionOptions extends RegisterAttentionNodeOptions {
  mwUrl?: string
  now?: Date
  expectedState?: "open" | "answered"
}

export interface AnswerAttentionResult {
  episode: string
  item: ChronicleAttentionItem
  projection: AttentionNodeOutcome
  synchronized: boolean
  receipt: string
}

async function writeReceipt(
  episodeDir: string,
  mwUrl: string,
  itemId: string,
  outcome: AttentionNodeOutcome,
  now: Date,
): Promise<string> {
  const file = join(episodeDir, ATTENTION_RECEIPT_FILE)
  let prior: ReceiptShape = {}
  try {
    prior = JSON.parse(await readFile(file, "utf8")) as ReceiptShape
  } catch {
    // First receipt, or unreadable prior: replace it with a truthful one.
  }
  const synchronized = outcome.state !== "pending" && outcome.verified
  const receipt: ReceiptShape = {
    ...prior,
    mw_url: mwUrl,
    synced_at: now.toISOString(),
    items: {
      ...(prior.items ?? {}),
      [itemId]: {
        node_id: outcome.node_id,
        state: outcome.state === "pending" ? "pending" : "registered",
        verified: outcome.verified,
        verified_at: synchronized ? now.toISOString() : undefined,
        error: outcome.error,
      },
    },
  }
  const tmp = `${file}.tmp-${process.pid}-${now.getTime()}`
  await writeFile(tmp, JSON.stringify(receipt, null, 2) + "\n", "utf8")
  await rename(tmp, file)
  return file
}

/**
 * Record one explicit answer. The lock makes the open→answered guard real for
 * concurrent app/MCP/CLI callers; no caller can silently overwrite another.
 */
export async function answerChronicleAttention(
  chronicleRoot: string,
  episodeRef: string,
  itemId: string,
  answerText: string,
  options: AnswerAttentionOptions = {},
): Promise<AnswerAttentionResult> {
  const answer = answerText.trim()
  if (!answer) throw new AttentionServiceError("invalid_answer", "answer must not be empty")
  if (answer.length > ATTENTION_ANSWER_MAX_CHARS) {
    throw new AttentionServiceError(
      "invalid_answer",
      `answer exceeds ${ATTENTION_ANSWER_MAX_CHARS} characters`,
    )
  }

  const episode = await resolveEpisode(chronicleRoot, episodeRef)
  const file = join(episode.dir, ATTENTION_FILE)
  const lockFile = `${file}.lock`
  let lock: Awaited<ReturnType<typeof open>>
  try {
    lock = await open(lockFile, "wx")
  } catch (error) {
    if (isNodeError(error, "EEXIST")) {
      throw new AttentionServiceError("busy", `${ATTENTION_FILE} is being updated; retry the answer`)
    }
    throw error
  }

  let item: AttentionItem
  const now = options.now ?? new Date()
  try {
    let raw: string
    let fileMode: number
    try {
      const fileStat = await stat(file)
      if (!fileStat.isFile()) throw new AttentionServiceError("store_not_found", `${file} is not a file`)
      if (fileStat.size > ATTENTION_MAX_BYTES) {
        throw new AttentionServiceError("malformed_store", `${ATTENTION_FILE} exceeds ${ATTENTION_MAX_BYTES} bytes`)
      }
      fileMode = fileStat.mode
      raw = await readFile(file, "utf8")
    } catch (error) {
      if (isNodeError(error, "ENOENT")) {
        throw new AttentionServiceError("store_not_found", `episode ${episode.name} has no ${ATTENTION_FILE}`)
      }
      throw error
    }

    const parsed = parseAttentionStore(raw)
    if (parsed.parseError) {
      throw new AttentionServiceError("malformed_store", `${ATTENTION_FILE} is malformed: ${parsed.parseError}`)
    }
    const index = parsed.items.findIndex((candidate) => candidate.id === itemId)
    if (index < 0) {
      throw new AttentionServiceError("item_not_found", `attention item '${itemId}' was not found in ${episode.name}`)
    }
    const current = parsed.items[index]
    const expected = options.expectedState ?? "open"
    if (current.state !== expected) {
      if (current.state === "answered") {
        throw new AttentionServiceError("already_answered", `attention item '${itemId}' is already answered`)
      }
      throw new AttentionServiceError(
        "stale_state",
        `attention item '${itemId}' is ${current.state}; caller expected ${expected}`,
      )
    }
    if (current.state !== "open") {
      throw new AttentionServiceError("already_answered", `attention item '${itemId}' is already answered`)
    }

    item = {
      ...current,
      state: "answered",
      answer,
      answered_at: now.toISOString().slice(0, 10),
    }
    parsed.items[index] = item
    const tmp = `${file}.tmp-${process.pid}-${now.getTime()}`
    try {
      await writeFile(tmp, serializeAttentionStore(parsed.items), { encoding: "utf8", mode: fileMode })
      await rename(tmp, file)
    } catch (error) {
      await rm(tmp, { force: true })
      throw error
    }
  } finally {
    await lock.close()
    await rm(lockFile, { force: true })
  }

  const mwUrl = (options.mwUrl ?? "").replace(/\/+$/, "")
  const projection = mwUrl
    ? (await syncEpisodeAttention(mwUrl, episode.name, [item], { fetchImpl: options.fetchImpl })).outcomes[0]
    : {
        state: "pending" as const,
        node_id: attentionNodeId(episode.name, item.id),
        verified: false,
        error: "no Chronicle medicine-wheel URL configured",
      }
  const receipt = await writeReceipt(episode.dir, mwUrl, item.id, projection, now)
  const synchronized = projection.state !== "pending" && projection.verified
  return {
    episode: episode.name,
    item: {
      ...item,
      episode: episode.name,
      registration: synchronized ? "registered" : "pending",
    },
    projection,
    synchronized,
    receipt: relative(chronicleRoot, receipt),
  }
}
