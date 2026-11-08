/**
 * The decompositions an episode holds (jgwill/Miadi#778): the episode's own
 * `.pde/` read from disk, and the `pdes:` list in `episode.yaml` for a PDE
 * kept in a repository. The contract is `@miadi/episodic-memory-schema`'s
 * episode-pde; this module reads the folder and writes the list.
 */

import { readFile, readdir, writeFile } from "node:fs/promises"
import { existsSync } from "node:fs"
import { dirname, join } from "node:path"
import { Scalar, isMap, isScalar, isSeq, parseDocument, type Document, type YAMLMap } from "yaml"
import {
  PDE_ENTRY_KEYS,
  isRelativePdePath,
  pdeFolderOf,
  pdeTitleOf,
  pdeUuidOf,
  toEpisodePdeEntry,
  type EpisodePdeEntry,
} from "@miadi/episodic-memory-schema"
import { missingManifestRemedy } from "./episode.js"

export type PdeErrorCode = "invalid_pde" | "pde_manifest_conflict"

export class PdeError extends Error {
  constructor(
    public readonly code: PdeErrorCode,
    message: string,
  ) {
    super(message)
    this.name = "PdeError"
  }
}

export function requirePdeUuid(raw: unknown): string {
  const uuid = pdeUuidOf(raw)
  if (!uuid) throw new PdeError("invalid_pde", `'${String(raw)}' is not a PDE uuid or a miadi-pde: reference`)
  return uuid
}

// ── The episode's own .pde/ ─────────────────────────────────────────────────

/** A PDE found in an episode's `.pde/` folder. */
export interface FolderPde {
  uuid: string
  /** The folder's `YYMMDDHHmm`. */
  stamp: string
  /** The folder, relative to the episode: `.pde/<stamp>--<uuid>` (children nest below their parent). */
  path: string
  /** For a nested PDE, the uuid of the PDE it was decomposed from. */
  parent?: string
  title?: string
  engine?: string
  model?: string
  /** When the decomposition was made, from `pde-<uuid>.json`. */
  made?: string
}

const MAX_DEPTH = 5

const str = (value: unknown): string | undefined => (typeof value === "string" && value.trim() ? value.trim() : undefined)

async function readJson(file: string): Promise<Record<string, unknown> | null> {
  try {
    const parsed: unknown = JSON.parse(await readFile(file, "utf8"))
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? (parsed as Record<string, unknown>) : null
  } catch {
    return null
  }
}

/**
 * Every PDE under `<episodeDir>/.pde`, parents before children, oldest first.
 * A folder that does not carry miaco's `<stamp>--<uuid>` name is not a PDE and
 * is not entered. Nothing outside the `.pde/` folder is read.
 */
export async function readEpisodePdeFolder(episodeDir: string): Promise<FolderPde[]> {
  const out: FolderPde[] = []
  const walk = async (dir: string, rel: string, parent: string | undefined, depth: number) => {
    if (depth > MAX_DEPTH) return
    let names: string[]
    try {
      names = (await readdir(dir, { withFileTypes: true })).filter((d) => d.isDirectory()).map((d) => d.name).sort()
    } catch {
      return
    }
    for (const name of names) {
      const folder = pdeFolderOf(name)
      if (!folder) continue
      const path = `${rel}/${name}`
      const json = await readJson(join(dir, name, `pde-${folder.uuid}.json`))
      const meta = await readJson(join(dir, name, "meta.json"))
      const pde: FolderPde = { uuid: folder.uuid, stamp: folder.stamp, path, ...(parent ? { parent } : {}) }
      const title = pdeTitleOf(json)
      if (title) pde.title = title
      const engine = str(json?.engine) ?? str(meta?.engine)
      if (engine) pde.engine = engine
      const model = str(json?.model) ?? str(meta?.model)
      if (model) pde.model = model
      const made = str(json?.timestamp) ?? str(meta?.created_at)
      if (made) pde.made = made
      out.push(pde)
      await walk(join(dir, name), path, folder.uuid, depth + 1)
    }
  }
  await walk(join(episodeDir, ".pde"), ".pde", undefined, 1)
  return out
}

// ── Manifest ────────────────────────────────────────────────────────────────

export interface UpsertEpisodePdeResult {
  entry: EpisodePdeEntry
  created: boolean
  /** Keys an existing entry lacked and now has. */
  filled: string[]
  wrote: boolean
  dryRun: boolean
}

function quoted(doc: Document, value: string): Scalar {
  const node = doc.createNode(value) as Scalar
  node.type = Scalar.QUOTE_SINGLE
  return node
}

function entryNode(doc: Document, entry: EpisodePdeEntry): YAMLMap {
  const map = doc.createNode({}) as YAMLMap
  for (const key of PDE_ENTRY_KEYS) {
    const value = entry[key]
    if (value === undefined || value === "") continue
    map.set(key, quoted(doc, value))
  }
  return map
}

/**
 * Add a PDE to `episode.yaml`'s `pdes:` list, or fill the keys an existing
 * entry for the same uuid lacks. Comments, key order and every other field
 * survive. Refuses a `pdes` key that is not a list, and an entry whose path is
 * absolute or climbs out.
 */
export async function upsertEpisodePde(input: { episodeYamlPath: string; entry: EpisodePdeEntry; dryRun?: boolean }): Promise<UpsertEpisodePdeResult> {
  if (input.entry.path !== undefined && !isRelativePdePath(input.entry.path)) {
    throw new PdeError("invalid_pde", `path '${input.entry.path}' must be relative to its repository or to the episode folder`)
  }
  if (!existsSync(input.episodeYamlPath)) {
    throw new PdeError("pde_manifest_conflict", missingManifestRemedy(dirname(input.episodeYamlPath)))
  }
  const doc = parseDocument(await readFile(input.episodeYamlPath, "utf8"))
  if (doc.errors.length > 0) {
    throw new PdeError("pde_manifest_conflict", `unreadable episode.yaml ${input.episodeYamlPath}: ${doc.errors[0]!.message}`)
  }
  if (!isMap(doc.contents)) {
    throw new PdeError("pde_manifest_conflict", `episode.yaml ${input.episodeYamlPath} is not a mapping`)
  }

  const list = doc.get("pdes", true)
  let created = false
  const filled: string[] = []
  let entry: EpisodePdeEntry
  if (list === undefined || list === null || (isScalar(list) && (list.value === null || list.value === undefined))) {
    created = true
    entry = input.entry
    const seq = doc.createNode([]) as unknown as { items: unknown[]; comment?: string | null }
    seq.items.push(entryNode(doc, entry))
    if (isScalar(list) && list.comment) seq.comment = list.comment
    doc.set("pdes", seq)
  } else if (!isSeq(list)) {
    throw new PdeError("pde_manifest_conflict", `pdes in ${input.episodeYamlPath} is not a list — refusing to overwrite`)
  } else {
    const index = list.items.findIndex((item) => toEpisodePdeEntry(isMap(item) ? item.toJSON() : item)?.uuid === input.entry.uuid)
    if (index < 0) {
      created = true
      entry = input.entry
      list.items.push(entryNode(doc, entry))
    } else {
      const item = list.items[index]
      if (!isMap(item)) {
        entry = input.entry
      } else {
        for (const key of PDE_ENTRY_KEYS) {
          const value = input.entry[key]
          if (value === undefined || value === "") continue
          const present = item.get(key)
          if (present === undefined || present === null || present === "") {
            item.set(key, quoted(doc, value))
            filled.push(key)
          }
        }
        entry = toEpisodePdeEntry(item.toJSON()) ?? input.entry
      }
    }
  }

  const wrote = (created || filled.length > 0) && !input.dryRun
  if (wrote) await writeFile(input.episodeYamlPath, doc.toString(), "utf8")
  return { entry, created, filled, wrote, dryRun: input.dryRun === true }
}
