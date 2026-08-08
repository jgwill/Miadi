/**
 * `inquiry-weave doctor` — the read-only debt ledger for the three-identity weave.
 *
 * Doctor looks and reports; it POSTs nothing and WRITES nothing. Every debt is
 * a fact about a weave that someone pays for later if nobody looks: an artefact
 * that never left its birth state, files nobody committed, commits nobody
 * pushed, an episode copy quietly ahead of its vessel, a weave the wheel has
 * never heard of. `status` answers "what is related"; `doctor` answers "what
 * is owed".
 *
 * Freshness is NOT reimplemented here — `classifyFreshness` (sync.ts) stays
 * the single authority, mapped onto the `never-synced` / `sync-stale` slugs.
 * The wheel is consulted with one `GET /api/inquiry-weaves` list-and-scan:
 * per-record GETs have been measured lying for edges (see lineage-edge.ts),
 * so the listing is the only read trusted here. A wheel that cannot be
 * reached yields `could-not-look` for that check only — never a failed run.
 */

import { readdir } from "node:fs/promises"
import { existsSync } from "node:fs"
import { execFile } from "node:child_process"
import { join } from "node:path"
import type { WeaveEnv } from "./env.js"
import { classifyFreshness } from "./sync.js"
import { readEpisodeWeave, type InquiryEntry } from "./weave.js"
import { weaveRecordId } from "./register.js"

export type DebtKind =
  | "artefact-missing"
  | "vessel-only"
  | "artefact-untracked"
  | "artefact-dirty"
  | "artefact-unpushed"
  | "episode-ahead"
  | "no-issue-anchor"
  | "never-synced"
  | "sync-stale"
  | "unregistered"
  | "could-not-look"

export interface Debt {
  kind: DebtKind
  detail: string
}

export interface WeaveDebtReport {
  id: string
  episode: string
  artefact: string
  artefactDir: string
  debts: Debt[]
  notes: string[]
}

export interface DoctorReport {
  chronicleRoot: string
  mwUrl: string
  wheelConsulted: boolean
  weaves: WeaveDebtReport[]
  warnings: string[]
}

/** An episode directory doctor will read — resolved by the CLI, never here. */
export interface DoctorEpisodeRef {
  name: string
  dir: string
  /** Relative to the chronicle root when inside it, absolute otherwise. */
  path: string
}

export interface GitResult {
  ok: boolean
  stdout: string
}

/** Injectable subprocess seam, like the transport seams elsewhere. */
export type GitRunner = (args: string[], cwd: string) => Promise<GitResult>

const nodeGit: GitRunner = (args, cwd) =>
  new Promise((resolvePromise) => {
    execFile("git", args, { cwd, maxBuffer: 16 * 1024 * 1024 }, (error, stdout) => {
      resolvePromise({ ok: error === null, stdout: stdout ?? "" })
    })
  })

/**
 * What `inquire` leaves behind: relation metadata only, no content. `.hch/` is
 * a gitignored issue-tooling payload, ignored by every content check here —
 * vessel-only, dirty, and the episode-ahead file comparison alike.
 */
const VESSEL_BIRTH_ENTRIES = new Set([".hch", ".weave.yaml", "AGENTS.md"])

const HCH_PATH_PATTERN = /(^|\/)\.hch(\/|$)/

/** Recursive relative file listing, `.hch/` subtrees excluded. Names only. */
async function listFiles(dir: string, prefix = ""): Promise<string[]> {
  const names: string[] = []
  const entries = await readdir(dir, { withFileTypes: true })
  for (const entry of entries) {
    if (entry.name === ".hch") continue
    const relPath = prefix === "" ? entry.name : `${prefix}/${entry.name}`
    if (entry.isDirectory()) {
      names.push(...(await listFiles(join(dir, entry.name), relPath)))
    } else {
      names.push(relPath)
    }
  }
  return names
}

export type WheelLookup =
  | { consulted: true; ids: Set<string> }
  | { consulted: false; reason: string }

interface StoredWeaveRecord {
  id?: unknown
}

/** The wheel answers `{"inquiry_weaves":[…]}` today; tolerate kin envelopes. */
function weaveRecordsFrom(payload: unknown): StoredWeaveRecord[] {
  if (Array.isArray(payload)) return payload as StoredWeaveRecord[]
  if (payload && typeof payload === "object") {
    const record = payload as Record<string, unknown>
    for (const key of ["inquiry_weaves", "weaves", "data", "items"]) {
      if (Array.isArray(record[key])) return record[key] as StoredWeaveRecord[]
    }
  }
  return []
}

export async function lookupRegisteredWeaveIds(
  mwUrl: string,
  fetchImpl: typeof fetch = fetch,
): Promise<WheelLookup> {
  const endpoint = `${mwUrl.replace(/\/+$/, "")}/api/inquiry-weaves`
  let response: Response
  try {
    response = await fetchImpl(endpoint)
  } catch (error) {
    return {
      consulted: false,
      reason: `medicine-wheel unreachable at ${endpoint}: ${(error as Error).message}`,
    }
  }
  if (!response.ok) {
    return { consulted: false, reason: `GET ${endpoint}: HTTP ${response.status}` }
  }
  let payload: unknown
  try {
    payload = await response.json()
  } catch (error) {
    return {
      consulted: false,
      reason: `GET ${endpoint} returned unreadable JSON: ${(error as Error).message}`,
    }
  }
  const ids = new Set<string>()
  for (const record of weaveRecordsFrom(payload)) {
    if (typeof record?.id === "string") ids.add(record.id)
  }
  return { consulted: true, ids }
}

async function examineArtefactContent(artefactDir: string, debts: Debt[]): Promise<void> {
  const entries = (await readdir(artefactDir)).filter((name) => !VESSEL_BIRTH_ENTRIES.has(name))
  if (entries.length === 0) {
    debts.push({
      kind: "vessel-only",
      detail:
        "nothing beyond AGENTS.md/.weave.yaml — the vessel's birth state never grew, no content that could help",
    })
  }
}

async function examineArtefactGit(
  artefactDir: string,
  git: GitRunner,
  debts: Debt[],
  notes: string[],
): Promise<void> {
  const toplevel = await git(["rev-parse", "--show-toplevel"], artefactDir)
  if (!toplevel.ok) {
    notes.push("artefact is not inside a git repo — tracked/dirty/unpushed not assessed")
    return
  }
  const repoDir = toplevel.stdout.trim()
  const tracked = await git(["ls-files", "--", artefactDir], repoDir)
  if (tracked.ok && tracked.stdout.trim() === "") {
    debts.push({
      kind: "artefact-untracked",
      detail: `inside ${repoDir} but no file of the artefact is tracked`,
    })
    return
  }
  const status = await git(["status", "--porcelain", "--", artefactDir], repoDir)
  const dirtyLines = status.stdout
    .split("\n")
    .filter((line) => line.trim() !== "" && !HCH_PATH_PATTERN.test(line.slice(3)))
  if (status.ok && dirtyLines.length > 0) {
    debts.push({
      kind: "artefact-dirty",
      detail: `${dirtyLines.length} modified/untracked file(s) inside the artefact dir`,
    })
  }
  const ahead = await git(["rev-list", "--count", "@{upstream}..HEAD", "--", artefactDir], repoDir)
  if (!ahead.ok) {
    notes.push(`containing repo ${repoDir} has no upstream — unpushed check skipped`)
    return
  }
  const count = Number(ahead.stdout.trim())
  if (Number.isFinite(count) && count > 0) {
    debts.push({
      kind: "artefact-unpushed",
      detail: `${count} commit(s) touching the artefact are not on the upstream of ${repoDir}`,
    })
  }
}

/**
 * The episode copy holding files the vessel lacks means someone wrote into the
 * synced mirror directly — the sync direction inverted. A future sync could
 * mask or clobber that work, so the filenames themselves are the detail.
 * Measured 2026-08-08 on ep311 (resolution-the-factory-draws-itself.md,
 * services-inventory-findings.md — episode-side only).
 */
async function examineEpisodeAhead(
  artefactDir: string,
  artefactExists: boolean,
  copyDir: string,
  debts: Debt[],
): Promise<void> {
  if (!existsSync(copyDir)) return
  const copyFiles = await listFiles(copyDir)
  const vesselFiles = new Set(artefactExists ? await listFiles(artefactDir) : [])
  const extras = copyFiles.filter((name) => !vesselFiles.has(name))
  if (extras.length === 0) return
  const shown = extras.slice(0, 5).join(", ")
  const more = extras.length > 5 ? ` … and ${extras.length - 5} more` : ""
  debts.push({
    kind: "episode-ahead",
    detail: `episode copy holds ${extras.length} file(s) the vessel lacks: ${shown}${more} — a future sync could clobber them`,
  })
}

async function examineWeave(
  env: WeaveEnv,
  episodePath: string,
  episodeDir: string,
  entry: InquiryEntry,
  wheel: WheelLookup,
  git: GitRunner,
): Promise<WeaveDebtReport> {
  const artefactDir = join(env.inquiryRoot, entry.artefact)
  const id = weaveRecordId(episodePath, entry.artefact)
  const debts: Debt[] = []
  const notes: string[] = []
  const artefactExists = existsSync(artefactDir)

  if (!artefactExists) {
    debts.push({ kind: "artefact-missing", detail: `${artefactDir} does not exist on this host` })
  } else {
    await examineArtefactContent(artefactDir, debts)
    await examineArtefactGit(artefactDir, git, debts, notes)
  }

  await examineEpisodeAhead(
    artefactDir,
    artefactExists,
    join(episodeDir, "inquiry", entry.artefact),
    debts,
  )

  // Freshness is reused, never reimplemented — sync.ts stays the authority.
  const freshness = await classifyFreshness(artefactDir, episodeDir, entry)
  if (freshness.state === "never-synced") {
    debts.push({
      kind: "never-synced",
      detail: "no sync has ever mirrored this artefact into the episode",
    })
  } else if (freshness.state === "stale" || freshness.state === "episode-copy-diverged") {
    debts.push({
      kind: "sync-stale",
      detail: freshness.diagnostics.join("; ") || "artefact changed since the last sync",
    })
  }

  if (!entry.issue) {
    debts.push({
      kind: "no-issue-anchor",
      detail:
        "no issue woven — the weave cannot be voiced back and an issue-keyed surface cannot address it",
    })
  }

  if (wheel.consulted) {
    if (!wheel.ids.has(id)) {
      debts.push({
        kind: "unregistered",
        detail: `the wheel holds no record for this weave — run 'inquiry-weave register'`,
      })
    }
  } else {
    debts.push({
      kind: "could-not-look",
      detail: `registration state unknown: ${wheel.reason}`,
    })
  }

  return { id, episode: episodePath, artefact: entry.artefact, artefactDir, debts, notes }
}

export interface DoctorOptions {
  fetchImpl?: typeof fetch
  git?: GitRunner
}

/**
 * Examine every weave the given episodes carry. Read-only throughout: files
 * are read, git is asked, the wheel is listed — nothing anywhere is changed.
 */
export async function doctorWeaves(
  env: WeaveEnv,
  episodes: DoctorEpisodeRef[],
  options: DoctorOptions = {},
): Promise<DoctorReport> {
  const git = options.git ?? nodeGit
  const wheel = await lookupRegisteredWeaveIds(env.mwUrl, options.fetchImpl)
  const weaves: WeaveDebtReport[] = []
  const warnings: string[] = []
  for (const episode of episodes) {
    let weave
    try {
      weave = await readEpisodeWeave(episode.dir)
    } catch (error) {
      warnings.push(`${episode.name}: ${(error as Error).message}`)
      continue
    }
    if (!weave) {
      warnings.push(`${episode.name}: no inquiry/weave.yaml — nothing is related to this episode`)
      continue
    }
    if (weave.inquiries.length === 0) {
      warnings.push(`${episode.name}: weave.yaml carries no inquiries`)
      continue
    }
    const episodePath = weave.episode?.path ?? episode.path
    for (const entry of weave.inquiries) {
      weaves.push(await examineWeave(env, episodePath, episode.dir, entry, wheel, git))
    }
  }
  return {
    chronicleRoot: env.chronicleRoot,
    mwUrl: env.mwUrl,
    wheelConsulted: wheel.consulted,
    weaves,
    warnings,
  }
}
