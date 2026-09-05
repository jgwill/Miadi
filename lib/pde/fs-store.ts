/**
 * PDE filesystem store — reads miaco-produced decompositions from `.pde/` folders.
 *
 * Folder contract (miaco >= 0.14): `<YYMMDDHHmm>--<uuid>/` holding
 * `pde-<uuid>.json`, `pde-<uuid>.md`, and (usually) `meta.json`. Children nest
 * as subfolders of the same shape.
 *
 * `meta.json` is parsed with plain JSON.parse and kept untyped: on-disk
 * schema_version ranges 1..7 and the Zod schema in `types/pde.ts` rejects most
 * of them. Never import `readPDEMeta` / `readTreeAuto` here.
 *
 * Ref: jgwill/Miadi — /api/pde/list and /api/pde/[uuid] fs+redis merge.
 */

import fs from "fs"
import path from "path"
import { harvestArtifacts } from "@/lib/pde/tree-reader"
import { trace } from "@/lib/tracer"
import type {
  DecompositionResult,
  PdeArtifactRef,
  PdeStoredEvent,
  PdeSummary,
  StoredDecomposition,
} from "@/lib/pde-types"

const FOLDER_RE = /^\d{10}--[0-9a-f-]{36}$/
const MAX_DEPTH = 5
const CACHE_TTL_MS = 10_000
const SKIP_DIRS = new Set(["node_modules", ".git"])

interface FsPdeRecord {
  id: string
  timestamp: string
  folderPath: string
  root: string
  episode: string | null
  json: Record<string, unknown>
  meta?: Record<string, unknown>
  markdownPath?: string
}

// ---------------------------------------------------------------------------
// Roots
// ---------------------------------------------------------------------------

function isDir(p: string): boolean {
  try {
    return fs.statSync(p).isDirectory()
  } catch {
    return false
  }
}

function chronicleRoot(): string | null {
  const raw = process.env.MIADI_CHRONICLE_ROOT
  if (!raw) return null
  return path.resolve(raw)
}

/**
 * Absolute `.pde` roots to scan.
 * `PDE_ROOTS` (colon-separated) wins when set; otherwise `<cwd>/.pde` plus
 * every existing `<MIADI_CHRONICLE_ROOT>/<episode>/.pde`.
 * Only directories that exist are returned.
 */
export function pdeRoots(): string[] {
  const fromEnv = process.env.PDE_ROOTS
  if (fromEnv && fromEnv.trim()) {
    return fromEnv
      .split(":")
      .map((s) => s.trim())
      .filter(Boolean)
      .map((s) => path.resolve(s))
      .filter(isDir)
  }

  const roots: string[] = []
  const local = path.resolve(process.cwd(), ".pde")
  if (isDir(local)) roots.push(local)

  const chronicle = chronicleRoot()
  if (chronicle && isDir(chronicle)) {
    let entries: fs.Dirent[] = []
    try {
      entries = fs.readdirSync(chronicle, { withFileTypes: true })
    } catch (e) {
      console.warn(`[pde/fs-store] cannot read MIADI_CHRONICLE_ROOT ${chronicle}: ${String(e)}`)
    }
    for (const entry of entries) {
      if (!entry.isDirectory() || entry.name.startsWith(".")) continue
      const candidate = path.join(chronicle, entry.name, ".pde")
      if (isDir(candidate)) roots.push(candidate)
    }
  }

  return roots
}

function episodeForRoot(root: string): string | null {
  const chronicle = chronicleRoot()
  if (!chronicle) return null
  const rel = path.relative(chronicle, root)
  if (!rel || rel.startsWith("..") || path.isAbsolute(rel)) return null
  const first = rel.split(path.sep)[0]
  return first || null
}

// ---------------------------------------------------------------------------
// Scan
// ---------------------------------------------------------------------------

function readJsonTolerant(file: string): Record<string, unknown> | null {
  try {
    const parsed = JSON.parse(fs.readFileSync(file, "utf-8"))
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>
    }
    console.warn(`[pde/fs-store] ${file} is not a JSON object; skipped`)
    return null
  } catch (e) {
    console.warn(`[pde/fs-store] cannot read ${file}: ${String(e)}`)
    return null
  }
}

/** Fallback timestamp from the folder prefix `YYMMDDHHmm` (treated as UTC). */
function timestampFromFolder(name: string): string {
  const m = /^(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})--/.exec(name)
  if (!m) return new Date(0).toISOString()
  const [, yy, mo, dd, hh, mi] = m
  return `20${yy}-${mo}-${dd}T${hh}:${mi}:00.000Z`
}

function readRecord(folderPath: string, root: string, episode: string | null): FsPdeRecord | null {
  const name = path.basename(folderPath)
  const uuid = name.slice(name.indexOf("--") + 2)
  const jsonPath = path.join(folderPath, `pde-${uuid}.json`)
  if (!fs.existsSync(jsonPath)) return null

  const json = readJsonTolerant(jsonPath)
  if (!json) return null

  const metaPath = path.join(folderPath, "meta.json")
  const meta = fs.existsSync(metaPath) ? readJsonTolerant(metaPath) ?? undefined : undefined

  const mdPath = path.join(folderPath, `pde-${uuid}.md`)
  const markdownPath = fs.existsSync(mdPath) ? mdPath : undefined

  const id = typeof json.id === "string" && json.id ? json.id : uuid
  const timestamp =
    (typeof json.timestamp === "string" && json.timestamp) ||
    (typeof meta?.created_at === "string" && (meta.created_at as string)) ||
    timestampFromFolder(name)

  return { id, timestamp, folderPath, root, episode, json, meta, markdownPath }
}

function walk(dir: string, depth: number, root: string, episode: string | null, out: FsPdeRecord[]): void {
  if (depth > MAX_DEPTH) return
  let entries: fs.Dirent[]
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true })
  } catch (e) {
    console.warn(`[pde/fs-store] cannot read ${dir}: ${String(e)}`)
    return
  }
  for (const entry of entries) {
    if (!entry.isDirectory()) continue
    if (SKIP_DIRS.has(entry.name)) continue
    const full = path.join(dir, entry.name)
    if (FOLDER_RE.test(entry.name)) {
      const rec = readRecord(full, root, episode)
      if (rec) out.push(rec)
    }
    walk(full, depth + 1, root, episode, out)
  }
}

let scanCache: { key: string; at: number; records: FsPdeRecord[]; roots: string[] } | null = null

function scan(): { records: FsPdeRecord[]; roots: string[] } {
  const roots = pdeRoots()
  const key = roots.join(":")
  const now = Date.now()
  if (scanCache && scanCache.key === key && now - scanCache.at < CACHE_TTL_MS) {
    return { records: scanCache.records, roots: scanCache.roots }
  }

  const records: FsPdeRecord[] = []
  for (const root of roots) {
    walk(root, 1, root, episodeForRoot(root), records)
  }
  // Dedupe by id (same folder reachable twice via PDE_ROOTS overlap); first wins.
  const seen = new Set<string>()
  const unique = records.filter((r) => (seen.has(r.id) ? false : (seen.add(r.id), true)))
  unique.sort((a, b) => (a.timestamp < b.timestamp ? 1 : a.timestamp > b.timestamp ? -1 : 0))

  scanCache = { key, at: now, records: unique, roots }
  trace("pde.fs.scan", { roots: roots.length, records: unique.length })
  return { records: unique, roots }
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

function str(v: unknown): string | undefined {
  return typeof v === "string" ? v : undefined
}

function strOrNull(v: unknown): string | null {
  return typeof v === "string" ? v : null
}

function excerpt(prompt: unknown): string {
  return String(prompt ?? "").replace(/\s+/g, " ").trim().slice(0, 160)
}

function toSummary(rec: FsPdeRecord): PdeSummary {
  const result = (rec.json.result ?? {}) as Partial<DecompositionResult>
  const primary = result.primary
  const meta = rec.meta ?? {}
  return {
    id: rec.id,
    timestamp: rec.timestamp,
    primaryAction: primary?.action ?? "",
    primaryTarget: primary?.target ?? "",
    secondaryCount: Array.isArray(result.secondary) ? result.secondary.length : 0,
    ambiguityCount: Array.isArray(result.ambiguities) ? result.ambiguities.length : 0,
    hasValidation: false,
    source: "fs",
    folderPath: rec.folderPath,
    root: rec.root,
    episode: rec.episode,
    engine: str(rec.json.engine) ?? str(meta.engine),
    model: str(rec.json.model) ?? str(meta.model),
    promptExcerpt: excerpt(rec.json.prompt),
    parentPdeId: strOrNull(meta.parent_pde_id),
    sessionId: strOrNull(meta.session_id),
    childKind: strOrNull(meta.child_kind),
  }
}

/**
 * List decompositions found on disk, newest first.
 * Never throws: unreadable folders are warned and skipped.
 */
export async function listFsDecompositions(options?: {
  limit?: number
  sessionId?: string
}): Promise<PdeSummary[]> {
  const limit = Math.max(1, options?.limit ?? 20)
  const { records } = scan()
  let items = records
  if (options?.sessionId) {
    items = items.filter((r) => r.meta?.session_id === options.sessionId)
  }
  return items.slice(0, limit).map(toSummary)
}

export interface FsDecomposition {
  event: PdeStoredEvent
  meta?: Record<string, unknown>
  artifacts: PdeArtifactRef[]
  folderPath: string
  root: string
  episode: string | null
}

/**
 * Resolve one decomposition by uuid from disk, or null when no root holds it.
 */
export async function getFsDecomposition(uuid: string): Promise<FsDecomposition | null> {
  const { records } = scan()
  const rec =
    records.find((r) => r.id === uuid) ??
    records.find((r) => path.basename(r.folderPath).endsWith(`--${uuid}`))
  if (!rec) return null

  const decomposition = {
    ...rec.json,
    id: rec.id,
    timestamp: rec.timestamp,
    ...(rec.markdownPath ? { markdownPath: rec.markdownPath } : {}),
  } as unknown as StoredDecomposition

  const event: PdeStoredEvent = {
    eventType: "pde_decomposition",
    eventId: rec.id,
    timestamp: rec.timestamp,
    decomposition,
    workdir: rec.folderPath,
    processedAt: rec.timestamp,
    workflow: "fs",
  }

  const parent = rec.meta?.parent_pde_id
  if (typeof parent === "string" && parent) {
    event.treeMeta = { parentPdeId: parent }
  }

  const artifacts: PdeArtifactRef[] = (await harvestArtifacts(rec.folderPath)).map((a) => ({
    name: a.name,
    path: a.path,
    kind: a.kind,
    size_bytes: a.size_bytes,
  }))

  return {
    event,
    meta: rec.meta,
    artifacts,
    folderPath: rec.folderPath,
    root: rec.root,
    episode: rec.episode,
  }
}
