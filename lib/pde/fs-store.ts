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
 * Ref: jgwill/Miadi#1150 — the `.pde` of each git worktree of a configured workspace.
 */

import fs from "fs"
import path from "path"
import { harvestArtifacts } from "@/lib/pde/tree-reader"
import { countSteers, readSteers } from "@/lib/pde/steers"
import { clearWorktreeCache, worktreePdeRoots } from "@/lib/pde/worktrees"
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
// The worktree pass reads many more folders than the main checkouts (116 roots on
// gaia on 2026-11-30), so its records are kept longer. A uuid that is not found
// refreshes them at once, see getFsDecomposition.
const WORKTREE_TTL_MS = 60_000
const WORKTREE_REFRESH_MIN_MS = 10_000
const SKIP_DIRS = new Set(["node_modules", ".git"])

/** Where a `.pde` root comes from and which workspace it belongs to. */
export interface PdeRootSpec {
  root: string // absolute, realpath-resolved .pde directory
  workspace: string // stc-workspaces id, CHRONICLE_WORKSPACE, or "cwd"
  label: string
  episode: string | null // chronicle episode folder name, else null
  branch: string | null // branch of the linked git worktree the root is in, else null
  worktree: string | null // path of that linked git worktree, else null
}

export const CHRONICLE_WORKSPACE = "miadi-chronicle"

interface FsPdeRecord {
  id: string
  timestamp: string
  folderPath: string
  root: string
  episode: string | null
  workspace: string
  branch: string | null
  worktree: string | null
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
 * 5. The `.pde` of every linked git worktree of a configured workspace, tagged
 *    with that workspace and the worktree's branch (jgwill/Miadi#1150). They come
 *    last, so a decomposition a main checkout or an episode already holds is
 *    read from there. `PDE_SCAN_WORKTREES=off` leaves this step out. When the
 *    running tree is itself such a worktree, step 3 tags it the same way.
 * Roots are deduplicated by realpath; only existing directories are returned.
 */
export function pdeRootSpecs(): PdeRootSpec[] {
  const specs: PdeRootSpec[] = []
  const seen = new Set<string>()
  const add = (
    root: string,
    workspace: string,
    label: string,
    episode: string | null,
    linked?: { branch: string | null; worktree: string },
  ) => {
    const rp = realpathSafe(root)
    if (seen.has(rp) || !isDir(rp)) return
    seen.add(rp)
    specs.push({ root: rp, workspace, label, episode, branch: linked?.branch ?? null, worktree: linked?.worktree ?? null })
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

  const linked = scanWorktrees()
    ? configured.flatMap((w) => worktreePdeRoots(w.localPath).map((r) => ({ ...r, id: w.id, label: w.label })))
    : []
  const linkedByRoot = new Map(linked.map((r) => [realpathSafe(r.root), r]))

  const cwdRoot = path.resolve(process.cwd(), ".pde")
  const cwdLinked = linkedByRoot.get(realpathSafe(cwdRoot))
  if (cwdLinked) add(cwdRoot, cwdLinked.id, cwdLinked.label, null, cwdLinked)
  else add(cwdRoot, "cwd", `${process.cwd()}/.pde`, null)

  const chronicle = chronicleRoot()
  if (chronicle && isDir(chronicle)) {
    let entries: fs.Dirent[] = []
    try {
      entries = fs.readdirSync(/*turbopackIgnore: true*/ chronicle, { withFileTypes: true })
    } catch (e) {
      console.warn(`[pde/fs-store] cannot read MIADI_CHRONICLE_ROOT ${chronicle}: ${String(e)}`)
    }
    for (const entry of entries) {
      if (!entry.isDirectory() || entry.name.startsWith(".")) continue
      add(path.join(chronicle, entry.name, ".pde"), CHRONICLE_WORKSPACE, "Miadi Chronicle episodes", entry.name)
    }
  }

  for (const r of linked) add(r.root, r.id, r.label, null, r)

  return specs
}

/** False when `PDE_SCAN_WORKTREES` is 0, off, false or no. */
function scanWorktrees(): boolean {
  const raw = (process.env.PDE_SCAN_WORKTREES ?? "").trim().toLowerCase()
  return !["0", "off", "false", "no"].includes(raw)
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
    branch: spec.branch,
    worktree: spec.worktree,
    json,
    meta,
    markdownPath,
  }
}

/** The uuid in a decomposition folder's name, `<YYMMDDHHmm>--<uuid>`. */
function folderUuid(name: string): string {
  return name.slice(name.indexOf("--") + 2)
}

/**
 * Collect the decompositions under `dir`. With `held`, a folder whose uuid is
 * already in the set is not read again (its children still are), and every
 * folder read is added to it: a worktree repeats each committed decomposition
 * of its repository.
 */
function walk(dir: string, depth: number, spec: PdeRootSpec, out: FsPdeRecord[], held?: Set<string>): void {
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
    if (FOLDER_RE.test(entry.name) && !held?.has(folderUuid(entry.name))) {
      const rec = readRecord(full, spec)
      if (rec) {
        out.push(rec)
        held?.add(folderUuid(entry.name))
      }
    }
    walk(full, depth + 1, spec, out, held)
  }
}

interface ScanResult {
  records: FsPdeRecord[]
  roots: string[]
  workspaces: PdeWorkspaceRef[]
}

let scanCache: { key: string; at: number; result: ScanResult } | null = null
let worktreeCache: { key: string; at: number; records: FsPdeRecord[] } | null = null
let worktreeRefreshedAt = 0

/**
 * The decompositions only a linked worktree holds. `held` names the folders the
 * other roots already gave. Kept for WORKTREE_TTL_MS.
 */
function worktreeRecords(specs: PdeRootSpec[], held: Set<string>): FsPdeRecord[] {
  if (specs.length === 0) return []
  const key = specs.map((s) => s.root).join(":")
  const now = Date.now()
  if (worktreeCache && worktreeCache.key === key && now - worktreeCache.at < WORKTREE_TTL_MS) {
    return worktreeCache.records
  }
  const records: FsPdeRecord[] = []
  for (const spec of specs) walk(spec.root, 1, spec, records, held)
  worktreeCache = { key, at: now, records }
  trace("pde.fs.worktrees", { roots: specs.length, records: records.length, ms: Date.now() - now })
  return records
}

/**
 * Forget what is kept about worktrees, so the next scan asks git and reads their
 * folders again. At most once per WORKTREE_REFRESH_MIN_MS. True when it did.
 */
function refreshWorktrees(): boolean {
  const now = Date.now()
  if (process.env.PDE_ROOTS?.trim() || !scanWorktrees()) return false // no worktree is read in those modes
  if (now - worktreeRefreshedAt < WORKTREE_REFRESH_MIN_MS) return false
  worktreeRefreshedAt = now
  clearWorktreeCache()
  worktreeCache = null
  scanCache = null
  return true
}

function scan(): ScanResult {
  const specs = pdeRootSpecs()
  const roots = specs.map((s) => s.root)
  const key = roots.join(":")
  const now = Date.now()
  if (scanCache && scanCache.key === key && now - scanCache.at < CACHE_TTL_MS) {
    return scanCache.result
  }

  // Main checkouts, the running tree and the episodes first. The linked worktrees
  // after them, reading only the folders those did not give (jgwill/Miadi#1150).
  const records: FsPdeRecord[] = []
  for (const spec of specs) {
    if (!spec.worktree) walk(spec.root, 1, spec, records)
  }
  const held = new Set(records.map((r) => folderUuid(path.basename(r.folderPath))))
  records.push(...worktreeRecords(specs.filter((s) => s.worktree), held))
  // Dedupe by id (same folder reachable twice via PDE_ROOTS overlap, or a
  // decomposition a worktree shares with its main checkout); first wins.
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
    branch: rec.branch,
    worktree: rec.worktree,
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
  branch: string | null
  worktree: string | null
}

/**
 * Resolve one decomposition by uuid from disk, or null when no root holds it.
 * A uuid that is not found may have been made in a worktree since the last
 * worktree pass, so that pass is run again once before answering null.
 */
export async function getFsDecomposition(uuid: string): Promise<FsDecomposition | null> {
  const find = (records: FsPdeRecord[]) =>
    records.find((r) => r.id === uuid) ??
    records.find((r) => path.basename(r.folderPath).endsWith(`--${uuid}`))
  let rec = find(scan().records)
  if (!rec && refreshWorktrees()) rec = find(scan().records)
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
    branch: rec.branch,
    worktree: rec.worktree,
  }
}
