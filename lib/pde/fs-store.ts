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
import { countSteers, readSteers } from "@/lib/pde/steers"
import { loadWorkspacesConfig } from "@/lib/stc/workspace-resolver"
import { trace } from "@/lib/tracer"
import type {
  DecompositionResult,
  PdeArtifactRef,
  PdeSteerRef,
  PdeStoredEvent,
  PdeSummary,
  PdeWorkspaceRef,
  StoredDecomposition,
} from "@/lib/pde-types"

const FOLDER_RE = /^\d{10}--[0-9a-f-]{36}$/
const MAX_DEPTH = 5
const CACHE_TTL_MS = 10_000
const SKIP_DIRS = new Set(["node_modules", ".git"])

/** Where a `.pde` root comes from and which workspace it belongs to. */
export interface PdeRootSpec {
  root: string // absolute, realpath-resolved .pde directory
  workspace: string // stc-workspaces id, CHRONICLE_WORKSPACE, or "cwd"
  label: string
  episode: string | null // chronicle episode folder name, else null
}

export const CHRONICLE_WORKSPACE = "miadi-chronicle"

interface FsPdeRecord {
  id: string
  timestamp: string
  folderPath: string
  root: string
  episode: string | null
  workspace: string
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

function realpathSafe(p: string): string {
  try {
    return fs.realpathSync(p)
  } catch {
    return path.resolve(p)
  }
}

/**
 * The `.pde` roots to scan, each tagged with the workspace it belongs to.
 *
 * Order and precedence:
 * 1. `PDE_ROOTS` (colon-separated) when set: those roots only, matched to a
 *    configured workspace by realpath when possible, else workspace "custom".
 * 2. Every `<localPath>/.pde` of `config/stc-workspaces.json` that exists.
 * 3. `<cwd>/.pde` (deduped: the running tree usually is one of the above).
 * 4. Every `<MIADI_CHRONICLE_ROOT>/<episode>/.pde`, workspace "miadi-chronicle".
 * Roots are deduplicated by realpath; only existing directories are returned.
 */
export function pdeRootSpecs(): PdeRootSpec[] {
  const specs: PdeRootSpec[] = []
  const seen = new Set<string>()
  const add = (root: string, workspace: string, label: string, episode: string | null) => {
    const rp = realpathSafe(root)
    if (seen.has(rp) || !isDir(rp)) return
    seen.add(rp)
    specs.push({ root: rp, workspace, label, episode })
  }

  let configured: Array<{ id: string; localPath: string; label: string }> = []
  try {
    configured = (loadWorkspacesConfig().workspaces ?? []).map((w) => ({
      id: w.id,
      localPath: w.localPath,
      label: w.repository || w.id, // short and recognizable; the description is too long for a <select>
    }))
  } catch (e) {
    console.warn(`[pde/fs-store] cannot read config/stc-workspaces.json: ${String(e)}`)
  }
  const byRealpath = new Map<string, { id: string; label: string }>()
  for (const w of configured) {
    byRealpath.set(realpathSafe(path.join(w.localPath, ".pde")), { id: w.id, label: w.label })
  }

  const fromEnv = process.env.PDE_ROOTS
  if (fromEnv && fromEnv.trim()) {
    for (const raw of fromEnv.split(":").map((x) => x.trim()).filter(Boolean)) {
      const match = byRealpath.get(realpathSafe(raw))
      add(raw, match?.id ?? "custom", match?.label ?? raw, null)
    }
    return specs
  }

  for (const w of configured) add(path.join(w.localPath, ".pde"), w.id, w.label, null)

  add(path.resolve(process.cwd(), ".pde"), "cwd", `${process.cwd()}/.pde`, null)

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
      add(path.join(chronicle, entry.name, ".pde"), CHRONICLE_WORKSPACE, "Miadi Chronicle episodes", entry.name)
    }
  }

  return specs
}

/** Absolute `.pde` roots to scan (see pdeRootSpecs for provenance). */
export function pdeRoots(): string[] {
  return pdeRootSpecs().map((s) => s.root)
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

function readRecord(folderPath: string, spec: PdeRootSpec): FsPdeRecord | null {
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

  return {
    id,
    timestamp,
    folderPath,
    root: spec.root,
    episode: spec.episode,
    workspace: spec.workspace,
    json,
    meta,
    markdownPath,
  }
}

function walk(dir: string, depth: number, spec: PdeRootSpec, out: FsPdeRecord[]): void {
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
      const rec = readRecord(full, spec)
      if (rec) out.push(rec)
    }
    walk(full, depth + 1, spec, out)
  }
}

interface ScanResult {
  records: FsPdeRecord[]
  roots: string[]
  workspaces: PdeWorkspaceRef[]
}

let scanCache: { key: string; at: number; result: ScanResult } | null = null

function scan(): ScanResult {
  const specs = pdeRootSpecs()
  const roots = specs.map((s) => s.root)
  const key = roots.join(":")
  const now = Date.now()
  if (scanCache && scanCache.key === key && now - scanCache.at < CACHE_TTL_MS) {
    return scanCache.result
  }

  const records: FsPdeRecord[] = []
  for (const spec of specs) {
    walk(spec.root, 1, spec, records)
  }
  // Dedupe by id (same folder reachable twice via PDE_ROOTS overlap); first wins.
  const seen = new Set<string>()
  const unique = records.filter((r) => (seen.has(r.id) ? false : (seen.add(r.id), true)))
  unique.sort((a, b) => (a.timestamp < b.timestamp ? 1 : a.timestamp > b.timestamp ? -1 : 0))

  // Workspace roster with counts from the full scan; only workspaces holding records.
  const counts = new Map<string, number>()
  for (const r of unique) counts.set(r.workspace, (counts.get(r.workspace) ?? 0) + 1)
  const chronicle = chronicleRoot()
  const workspaces: PdeWorkspaceRef[] = []
  const listed = new Set<string>()
  for (const spec of specs) {
    if (listed.has(spec.workspace)) continue
    const count = counts.get(spec.workspace) ?? 0
    if (count === 0) continue
    listed.add(spec.workspace)
    workspaces.push({
      id: spec.workspace,
      label: spec.label,
      path: spec.workspace === CHRONICLE_WORKSPACE && chronicle ? chronicle : spec.root,
      count,
    })
  }
  workspaces.sort((a, b) => b.count - a.count || a.id.localeCompare(b.id))

  const result: ScanResult = { records: unique, roots, workspaces }
  scanCache = { key, at: now, result }
  trace("pde.fs.scan", { roots: roots.length, records: unique.length, workspaces: workspaces.length })
  return result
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
    workspace: rec.workspace,
    steerCount: countSteers(rec.folderPath),
  }
}

/** The workspace roster (id, label, path, count) from the full scan. */
export function listFsWorkspaces(): PdeWorkspaceRef[] {
  return scan().workspaces
}

/**
 * List decompositions found on disk, newest first.
 * Never throws: unreadable folders are warned and skipped.
 */
export async function listFsDecompositions(options?: {
  limit?: number
  sessionId?: string
  workspace?: string
}): Promise<PdeSummary[]> {
  const limit = Math.max(1, options?.limit ?? 20)
  const { records } = scan()
  let items = records
  if (options?.workspace && options.workspace !== "all") {
    items = items.filter((r) => r.workspace === options.workspace)
  }
  if (options?.sessionId) {
    items = items.filter((r) => r.meta?.session_id === options.sessionId)
  }
  return items.slice(0, limit).map(toSummary)
}

export interface FsDecomposition {
  event: PdeStoredEvent
  meta?: Record<string, unknown>
  artifacts: PdeArtifactRef[]
  steers: PdeSteerRef[]
  folderPath: string
  root: string
  episode: string | null
  workspace: string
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

  const steers = await readSteers(rec.folderPath)

  return {
    event,
    meta: rec.meta,
    artifacts,
    steers,
    folderPath: rec.folderPath,
    root: rec.root,
    episode: rec.episode,
    workspace: rec.workspace,
  }
}
