/**
 * The chronicle NOTEBOOK contract — a Deep Diver notebook held by an episode.
 *
 * A notebook is a Gemini Notebook built from an episode's reviews and
 * screenwalks by the `miadi-deepdiver` plugin (the T6 production pipeline,
 * jgwill/miadi-orchestration-kit). It has one public address,
 * `https://notebook.google.com/notebook/<uuid>`, and the episode keeps what the
 * notebook made (infographic, video overview, report, the questions asked)
 * under `captures/notebook-<uuid>/` with the notebook's own `manifest.json`.
 *
 * Episodes 120, 140 and 550 wrote the `notebooks:` list by hand before this
 * contract existed; this module types exactly what they wrote. Like a review
 * (jgwill/Miadi#630) and a foundation (#713), a notebook is one reusable node
 * on the wheel (`notebook:<uuid>`), the episode relates to it with an edge
 * naming what it does with it (`cites` when nobody said), and the manifest
 * keeps the episode's own record. A notebook URL in `references:` is read as
 * a held notebook too.
 *
 * Manifest shape (`episode.yaml`):
 *
 *   notebooks:
 *     - id: 0ae51b4c-8ed2-4ee2-a641-2c7e88b7e2ea
 *       url: https://notebook.google.com/notebook/0ae51b4c-8ed2-4ee2-a641-2c7e88b7e2ea
 *       path: captures/notebook-0ae51b4c-8ed2-4ee2-a641-2c7e88b7e2ea
 *       relation: cites
 *       made_by: miadisabelle/deepdiver (tmux miadi-deepdiver, session 8a83dab6)
 *       sources:
 *         - miadi-review:d64a2fdf-2dbe-48f9-8199-251e5d01a41f
 *         - miadi-review:e29a4fc3-302a-4309-8ad9-39085ee26283 v10
 *         - miadi-screenwalk:2610061207
 *         - https://youtu.be/HMXMDDe3HIA
 *       files: [manifest.json, asked.md, README.md, …]
 *       added: 2026-10-07T17:23:39Z
 *
 * A source may carry the review version it was read at (`… v10`, Episode 120)
 * or not (Episode 550); `parseNotebookSource` reads both. Pure — no fs, no
 * fetch. Ref: jgwill/miadi-orchestration-kit#80 (A1), jgwill/Miadi#743.
 */

/** The portable reference form: `miadi-notebook:<uuid>`. */
export const NOTEBOOK_REFERENCE_PREFIX = "miadi-notebook:"

/** Wheel node ids for notebooks: `notebook:<uuid>`. */
export const NOTEBOOK_NODE_PREFIX = "notebook:"

/** The wheel metadata kind a notebook node carries. */
export const NOTEBOOK_NODE_KIND = "miadi_notebook"

/** Where Gemini Notebook serves a notebook. */
export const NOTEBOOK_URL_BASE = "https://notebook.google.com/notebook"

/** Where an episode keeps what a notebook made: `captures/notebook-<uuid>/`. */
export const NOTEBOOK_FOLDER_PREFIX = "captures/notebook-"

/** What an episode does with a notebook when nobody said: "Episode cites Notebook". */
export const DEFAULT_NOTEBOOK_RELATION = "cites"

/** The entry's keys in the order the manifest writes them. */
export const NOTEBOOK_ENTRY_KEYS = ["id", "url", "path", "relation", "made_by", "sources", "files", "added"] as const

const NOTEBOOK_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function isNotebookId(value: unknown): value is string {
  return typeof value === "string" && NOTEBOOK_ID.test(value)
}

export function notebookNodeId(id: string): string {
  return `${NOTEBOOK_NODE_PREFIX}${id.toLowerCase()}`
}

export function notebookReference(id: string): string {
  return `${NOTEBOOK_REFERENCE_PREFIX}${id.toLowerCase()}`
}

export function notebookUrl(id: string, base: string = NOTEBOOK_URL_BASE): string {
  return `${base.replace(/\/+$/, "")}/${id.toLowerCase()}`
}

/** The vessel-relative folder a notebook's files live in, whatever a hand edit wrote. */
export function notebookFolder(id: string): string {
  return `${NOTEBOOK_FOLDER_PREFIX}${id.toLowerCase()}`
}

export interface NotebookRef {
  /** The notebook UUID, lower-case. */
  id: string
  /** The canonical public page. */
  url: string
}

/**
 * Read a notebook reference: the Gemini Notebook URL (with or without a
 * trailing path or query), `miadi-notebook:<uuid>`, `notebook:<uuid>`, or a
 * bare uuid. Null for anything else.
 */
export function parseNotebookRef(input: unknown, options: { base?: string; bare?: boolean } = {}): NotebookRef | null {
  const base = (options.base ?? NOTEBOOK_URL_BASE).replace(/\/+$/, "")
  if (typeof input !== "string") return null
  const raw = input.trim()
  if (!raw) return null
  // A bare uuid is a notebook only where a notebook is expected (`notebooks:`); in `references:` it may be a review (F16).
  for (const prefix of options.bare === false ? [NOTEBOOK_REFERENCE_PREFIX, NOTEBOOK_NODE_PREFIX] : ["", NOTEBOOK_REFERENCE_PREFIX, NOTEBOOK_NODE_PREFIX]) {
    const rest = raw.toLowerCase().startsWith(prefix) ? raw.slice(prefix.length) : null
    if (rest !== null && isNotebookId(rest)) {
      const id = rest.toLowerCase()
      return { id, url: notebookUrl(id, base) }
    }
  }
  let url: URL
  let origin: URL
  try {
    url = new URL(raw)
    origin = new URL(base)
  } catch {
    return null
  }
  if (url.origin !== origin.origin) return null
  const prefix = origin.pathname.replace(/\/+$/, "")
  if (!url.pathname.startsWith(`${prefix}/`)) return null
  const id = url.pathname.slice(prefix.length + 1).split("/")[0] ?? ""
  if (!isNotebookId(id)) return null
  return { id: id.toLowerCase(), url: notebookUrl(id, base) }
}

/** One line of a notebook's `sources`, which may carry the version it was read at. */
export interface NotebookSourceRef {
  /** The reference as written, without the version suffix. */
  reference: string
  /** The review version the notebook read, when the line says `… vN`. */
  version?: number
}

/** `miadi-review:<uuid> v10` → the reference and 10; `miadi-screenwalk:2610061207` → the reference alone. */
export function parseNotebookSource(text: unknown): NotebookSourceRef | null {
  if (typeof text !== "string") return null
  const raw = text.trim()
  if (!raw) return null
  const m = /^(.*?)\s+v(\d+)$/i.exec(raw)
  if (m && m[1]) return { reference: m[1].trim(), version: Number(m[2]) }
  return { reference: raw }
}

/** One notebook as an episode records it. The keys are the manifest's. */
export interface EpisodeNotebookEntry {
  /** The notebook UUID, lower-case. */
  id: string
  /** Canonical public page. */
  url: string
  /** `captures/notebook-<uuid>`, present when the episode keeps the notebook's files. */
  path?: string
  /** What the episode does with the notebook: completes "Episode <relation> Notebook". */
  relation?: string
  /** Who made it, as the maker wrote it (tool, commit, session). */
  made_by?: string
  /** What the notebook was built from, each line as written (see `parseNotebookSource`). */
  sources?: string[]
  /** The files the episode keeps, relative to `path`. */
  files?: string[]
  /** ISO timestamp (or date) the notebook entered the episode. */
  added?: string
}

export interface ObservedEpisodeNotebook extends EpisodeNotebookEntry {
  /** `notebooks` for a structured entry, `references` for a notebook URL or `miadi-notebook:` citation. */
  declared: "notebooks" | "references"
}

function text(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined
}

function strings(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) return undefined
  const out = value.map(text).filter((s): s is string => Boolean(s))
  return out.length ? out : undefined
}

function stamp(value: unknown): string | undefined {
  if (value instanceof Date) return value.toISOString()
  return text(value)
}

/** Tolerant reader for one `notebooks:` item. Null when it names no notebook. */
export function toEpisodeNotebookEntry(raw: unknown): EpisodeNotebookEntry | null {
  if (typeof raw === "string") {
    const ref = parseNotebookRef(raw)
    return ref ? { id: ref.id, url: ref.url } : null
  }
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return null
  const r = raw as Record<string, unknown>
  const ref = parseNotebookRef(r.id) ?? parseNotebookRef(r.url)
  if (!ref) return null
  const entry: EpisodeNotebookEntry = { id: ref.id, url: ref.url }
  // The folder is declared by the id, never taken from the file: a notebook's
  // files are `captures/notebook-<uuid>`, whatever a hand edit wrote. It is
  // present when the entry says the episode keeps files (a path or a list).
  const files = strings(r.files)
  if (text(r.path) || files) entry.path = notebookFolder(ref.id)
  const relation = text(r.relation)
  if (relation) entry.relation = relation
  const madeBy = text(r.made_by) ?? text(r.madeBy)
  if (madeBy) entry.made_by = madeBy
  const sources = strings(r.sources)
  if (sources) entry.sources = sources
  if (files) entry.files = files
  const added = stamp(r.added)
  if (added) entry.added = added
  return entry
}

/**
 * Every notebook a parsed `episode.yaml` holds: the structured `notebooks:`
 * list first, then notebook URLs or `miadi-notebook:` citations in
 * `references:` the list does not already name. One entry per notebook.
 */
export function readEpisodeNotebooks(manifest: unknown): ObservedEpisodeNotebook[] {
  if (typeof manifest !== "object" || manifest === null) return []
  const m = manifest as Record<string, unknown>
  const out: ObservedEpisodeNotebook[] = []
  const seen = new Set<string>()
  for (const item of Array.isArray(m.notebooks) ? m.notebooks : []) {
    const entry = toEpisodeNotebookEntry(item)
    if (!entry || seen.has(entry.id)) continue
    seen.add(entry.id)
    out.push({ ...entry, declared: "notebooks" })
  }
  for (const reference of Array.isArray(m.references) ? m.references : []) {
    const ref = parseNotebookRef(reference, { bare: false })
    if (!ref || seen.has(ref.id)) continue
    seen.add(ref.id)
    out.push({ id: ref.id, url: ref.url, declared: "references" })
  }
  return out
}
