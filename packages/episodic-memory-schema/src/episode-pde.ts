/**
 * The chronicle PDE contract — a decomposition an episode holds.
 *
 * A PDE is what `miaco decompose run` makes of a prompt: a folder
 * `<YYMMDDHHmm>--<uuid>/` in a `.pde/` directory, holding `pde-<uuid>.json`,
 * `pde-<uuid>.md` and usually `meta.json`, with children nested as subfolders
 * of the same shape.
 *
 * An episode holds a PDE in one of two ways:
 *
 * - by folder: every PDE under the episode's own `.pde/` belongs to it, and
 *   nothing has to be written for that;
 * - by declaration: a PDE kept in a repository joins through the `pdes:` list,
 *   which the episode door writes.
 *
 * Episode 044's hand-written `root_pde:` field (uuid, engine, model, session,
 * dir) is read as the record of the PDE it names, so no manifest is migrated.
 *
 * Manifest shape (`episode.yaml`):
 *
 *   pdes:
 *     - uuid: 1c6d8629-5587-4a0e-a001-538f48482f88
 *       title: outline the chapters of episode 044
 *       repo: jgwill/Miadi
 *       path: .pde/2610131206--1c6d8629-5587-4a0e-a001-538f48482f88
 *       commit: 499f052
 *       issue: jgwill/Miadi#778
 *       relation: is-decomposed-in
 *       added: '2026-10-13T16:30:00.000Z'
 *
 * `path` is relative to `repo` when one is named, and to the episode folder
 * otherwise. It is never absolute: an absolute path resolves on one host only
 * (jgwill/Miadi#622). The address carries the identity and no location:
 * `miadi-pde:<uuid>`.
 *
 * Pure — no fs, no fetch. Ref: jgwill/Miadi#778.
 */

/** The portable reference form: `miadi-pde:<uuid>`. */
export const PDE_REFERENCE_PREFIX = "miadi-pde:"

/** What an episode does with a PDE when nobody said: "Episode is-decomposed-in PDE". */
export const DEFAULT_PDE_RELATION = "is-decomposed-in"

/** The entry's keys in the order the manifest writes them. */
export const PDE_ENTRY_KEYS = ["uuid", "title", "repo", "path", "commit", "engine", "model", "session", "issue", "relation", "added"] as const

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

/** The folder name miaco writes: `<YYMMDDHHmm>--<uuid>`. */
export const PDE_FOLDER_RE = /^(\d{10})--([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/

const REPO = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/

export function isPdeUuid(value: unknown): value is string {
  return typeof value === "string" && UUID.test(value)
}

export function pdeReference(uuid: string): string {
  return `${PDE_REFERENCE_PREFIX}${uuid}`
}

/** The uuid a `miadi-pde:` reference or a bare uuid names, lower-cased, or null. `//` is accepted on input. */
export function pdeUuidOf(reference: unknown): string | null {
  if (typeof reference !== "string") return null
  const raw = reference.trim()
  const m = /^miadi-pde:(?:\/\/)?([^/?#\s]+)\/?(?:[?#][^\s]*)?$/i.exec(raw)
  const uuid = (m ? m[1]! : raw).toLowerCase()
  return isPdeUuid(uuid) ? uuid : null
}

/** The stamp and uuid of a PDE folder name, or null. */
export function pdeFolderOf(name: unknown): { stamp: string; uuid: string } | null {
  if (typeof name !== "string") return null
  const m = PDE_FOLDER_RE.exec(name)
  return m ? { stamp: m[1]!, uuid: m[2]! } : null
}

/** A relative path with `/` separators: no leading slash, no `..`, no backslash, no drive letter. */
export function isRelativePdePath(value: unknown): value is string {
  if (typeof value !== "string" || !value.trim()) return false
  const p = value.trim()
  return !p.startsWith("/") && !p.includes("\\") && !/^[A-Za-z]:/.test(p) && !p.split("/").includes("..")
}

/** One PDE as an episode records it. The keys are the manifest's. */
export interface EpisodePdeEntry {
  uuid: string
  /** What the decomposition is about: its primary action and target, as the room shows it. */
  title?: string
  /** The repository holding a PDE kept outside the episode, `owner/repo`. */
  repo?: string
  /** The PDE folder, relative to `repo`, or to the episode folder when no repo is named. */
  path?: string
  /** The commit the episode stood on. */
  commit?: string
  /** The engine and model that decomposed it. */
  engine?: string
  model?: string
  /** The engine session that made it. */
  session?: string
  /** The issue that follows it, `owner/repo#N`. */
  issue?: string
  /** What the episode does with it: completes "Episode <relation> PDE". */
  relation?: string
  /** ISO timestamp the PDE entered the episode. */
  added?: string
}

export interface ObservedEpisodePde extends EpisodePdeEntry {
  /** `pdes` for a structured entry, `root_pde` for the hand-written field, `references` for a `miadi-pde:` citation. */
  declared: "pdes" | "root_pde" | "references"
}

function text(value: unknown): string | undefined {
  if (typeof value === "number" && Number.isFinite(value)) return String(value)
  return typeof value === "string" && value.trim() ? value.trim() : undefined
}

/** A path as the manifest keeps it: trimmed, without `./` or a trailing slash. */
function relativePath(value: unknown): string | undefined {
  if (!isRelativePdePath(value)) return undefined
  const p = value.trim().replace(/^(\.\/)+/, "").replace(/\/+$/, "")
  return p || undefined
}

/** Tolerant reader for one `pdes:` item. Null when it names no uuid. A path that is absolute or climbs out is dropped. */
export function toEpisodePdeEntry(raw: unknown): EpisodePdeEntry | null {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return null
  const r = raw as Record<string, unknown>
  const uuid = pdeUuidOf(text(r.uuid) ?? text(r.id))
  if (!uuid) return null
  const entry: EpisodePdeEntry = { uuid }
  const title = text(r.title)
  if (title) entry.title = title
  const repo = text(r.repo)
  if (repo && REPO.test(repo)) entry.repo = repo
  const path = relativePath(r.path) ?? relativePath(r.dir)
  if (path) entry.path = path
  for (const key of ["commit", "engine", "model", "session", "issue", "relation"] as const) {
    const value = text(r[key])
    if (value) entry[key] = value
  }
  const added = r.added instanceof Date ? r.added.toISOString() : text(r.added)
  if (added) entry.added = added
  return entry
}

/**
 * Every PDE a parsed `episode.yaml` declares: the `pdes:` list first, then the
 * hand-written `root_pde:` field (filling what a `pdes:` entry for the same
 * uuid lacks), then `miadi-pde:` citations in `references:`. One entry per
 * uuid. The PDEs an episode holds by folder are read from disk by the door.
 */
export function readEpisodePdes(manifest: unknown): ObservedEpisodePde[] {
  if (typeof manifest !== "object" || manifest === null) return []
  const m = manifest as Record<string, unknown>
  const out: ObservedEpisodePde[] = []
  const byUuid = new Map<string, ObservedEpisodePde>()
  for (const item of Array.isArray(m.pdes) ? m.pdes : []) {
    const entry = toEpisodePdeEntry(item)
    if (!entry || byUuid.has(entry.uuid)) continue
    const observed: ObservedEpisodePde = { ...entry, declared: "pdes" }
    byUuid.set(entry.uuid, observed)
    out.push(observed)
  }
  const root = toEpisodePdeEntry(m.root_pde)
  if (root) {
    const present = byUuid.get(root.uuid)
    if (present) {
      for (const key of PDE_ENTRY_KEYS) if (present[key] === undefined && root[key] !== undefined) (present as unknown as Record<string, unknown>)[key] = root[key]
    } else {
      const observed: ObservedEpisodePde = { ...root, declared: "root_pde" }
      byUuid.set(root.uuid, observed)
      out.push(observed)
    }
  }
  for (const reference of Array.isArray(m.references) ? m.references : []) {
    if (typeof reference !== "string" || !/^miadi-pde:/i.test(reference.trim())) continue
    const uuid = pdeUuidOf(reference)
    if (!uuid || byUuid.has(uuid)) continue
    const observed: ObservedEpisodePde = { uuid, declared: "references" }
    byUuid.set(uuid, observed)
    out.push(observed)
  }
  return out
}

/** The title a decomposition gives itself, from `pde-<uuid>.json`: its primary action and target. */
export function pdeTitleOf(decomposition: unknown): string | undefined {
  if (typeof decomposition !== "object" || decomposition === null) return undefined
  const d = decomposition as Record<string, unknown>
  const result = typeof d.result === "object" && d.result !== null ? (d.result as Record<string, unknown>) : d
  const primary = typeof result.primary === "object" && result.primary !== null ? (result.primary as Record<string, unknown>) : null
  const action = text(primary?.action)
  const target = text(primary?.target)
  const title = [action, target].filter(Boolean).join(" ")
  return title || undefined
}
