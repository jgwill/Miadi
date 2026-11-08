// Where an Author's Desk lives: one file per author in the episode that holds
// the work, `<episode>/desk/<author-key>.desk.json`, beside the last crossing
// the author ran, `<episode>/desk/<author-key>.crossing.json`.
//
// Every save is held to two checks before it is written. The revision the
// writer was shown must still be the one on disk (sha256, as
// @miadi/episode-vessel guards a vessel file), and `validateDeskChange` must
// find no error between the two saves: no revision edited or removed, no
// suggestion rewritten, no decision erased, no author replaced. The write is
// atomic. Ref: jgwill/Miadi#780.
import { execFile } from "node:child_process"
import crypto from "node:crypto"
import fs from "node:fs"
import path from "node:path"
import { listEpisodes, parseEpisodeFolder, readEpisodeSummary, resolveEpisodeDir } from "@miadi/episode-vessel"
import { validateDesk, validateDeskChange, type AuthorsDesk, type ValidationIssue } from "@miadi/authors-desk"
import { chronicleGitRoot, landPaths, preflightChronicle, withChronicleLock } from "@miadi/inquiry-weave"
import { chronicleRoot } from "@/app/chronicle/lib/getManifest"

export const DESK_FOLDER = "desk"
const AUTHOR_KEY = /^[a-z0-9][a-z0-9._-]{0,79}$/

/** A person id or an agent's name as a file-safe key. */
export function authorKeyOf(value: string): string | null {
  const key = value
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "-")
    .replace(/^[-.]+|-+$/g, "")
    .slice(0, 80)
  return AUTHOR_KEY.test(key) ? key : null
}

export function isAuthorKey(value: unknown): value is string {
  return typeof value === "string" && AUTHOR_KEY.test(value)
}

export const deskFile = (key: string) => `${DESK_FOLDER}/${key}.desk.json`
export const crossingFile = (key: string) => `${DESK_FOLDER}/${key}.crossing.json`

export interface DeskEpisode {
  /** The folder name. */
  name: string
  number: number
  title: string
  /** The shortest address that names this episode alone. */
  address: string
}

const CODES = { 400: "bad_request", 403: "forbidden", 404: "not_found", 409: "conflict", 422: "refused", 500: "desk_unreadable", 502: "upstream_failed", 503: "unavailable" } as const

export class DeskError extends Error {
  readonly code: string
  constructor(
    public readonly status: keyof typeof CODES,
    message: string,
    public readonly detail: { issues?: ValidationIssue[]; revision?: string | null; desk?: AuthorsDesk | null } = {},
  ) {
    super(message)
    this.name = "DeskError"
    this.code = CODES[status]
  }
}

/**
 * An episode a desk may open in: a folder on the shelf, named by number or
 * folder name, that has its own `episode.yaml`. A folder without a manifest is
 * not an episode the chronicle holds yet, and a desk does not open there.
 */
export function resolveDeskEpisode(ref: string): DeskEpisode {
  // Next hands a dynamic segment over decoded; decode again only what still holds an escape.
  let value = (ref ?? "").trim()
  try {
    if (/%[0-9a-f]{2}/i.test(value)) value = decodeURIComponent(value).trim()
  } catch {}
  const root = chronicleRoot()
  let name: string | null = null
  if (parseEpisodeFolder(value)) name = value
  else {
    const numeric = /^(?:ep(?:isode)?[-_ ]?)?0*(\d{1,5})$/i.exec(value)
    if (numeric) {
      const wanted = Number.parseInt(numeric[1]!, 10)
      const matches = listEpisodes({ root }).filter((episode) => episode.number === wanted)
      if (matches.length === 1) name = matches[0]!.episodePath
    }
  }
  if (!name) throw new DeskError(404, `No single episode answers to "${value}".`)
  let dir: string
  try {
    dir = resolveEpisodeDir(name, { root }).dir
  } catch {
    throw new DeskError(404, `Episode ${name} is not on the shelf.`)
  }
  const manifest = path.join(dir, "episode.yaml")
  if (!fs.existsSync(manifest) || !fs.lstatSync(manifest).isFile()) {
    throw new DeskError(404, `${name} has no episode.yaml, so the chronicle does not hold it yet; a desk opens only in an episode it holds.`)
  }
  const summary = readEpisodeSummary(name, { root })
  const unique = listEpisodes({ root }).filter((episode) => episode.number === summary.number).length === 1
  return {
    name,
    number: summary.number,
    title: summary.title,
    address: `miadi-chronicle:${unique ? summary.number : name}`,
  }
}

const sha256 = (text: string) => crypto.createHash("sha256").update(text, "utf8").digest("hex")

function episodeDir(episode: DeskEpisode): string {
  return resolveEpisodeDir(episode.name, { root: chronicleRoot() }).dir
}

/** The desk folder, created on first use; never a symlink. */
function deskDir(episode: DeskEpisode, create: boolean): string | null {
  const dir = path.join(episodeDir(episode), DESK_FOLDER)
  try {
    const stat = fs.lstatSync(dir)
    if (stat.isSymbolicLink() || !stat.isDirectory()) throw new DeskError(400, "The episode's desk folder is not a plain folder.")
    return dir
  } catch (error) {
    if (error instanceof DeskError) throw error
    if (!create) return null
    fs.mkdirSync(dir, { mode: 0o2775 })
    return dir
  }
}

function readText(file: string): string | null {
  try {
    const stat = fs.lstatSync(file)
    if (stat.isSymbolicLink() || !stat.isFile()) return null
    return fs.readFileSync(file, "utf8")
  } catch {
    return null
  }
}

function writeAtomic(file: string, content: string, expected: string | null): void {
  const temporary = path.join(path.dirname(file), `.${path.basename(file)}-${process.pid}-${Date.now()}.tmp`)
  try {
    fs.writeFileSync(temporary, content, { encoding: "utf8", flag: "wx", mode: 0o664 })
    // The revision is checked again just before the rename, as the vessel does.
    const latest = readText(file)
    if ((latest === null ? null : sha256(latest)) !== expected) {
      throw new DeskError(409, "The desk changed while saving. Your text is kept; reload and save again.", {
        revision: latest === null ? null : sha256(latest),
      })
    }
    fs.renameSync(temporary, file)
  } finally {
    if (fs.existsSync(temporary)) fs.unlinkSync(temporary)
  }
}

export interface StoredDesk {
  desk: AuthorsDesk | null
  /** sha256 of the file as read, or null when the author has no desk here yet. */
  revision: string | null
}

export function readDesk(episode: DeskEpisode, key: string): StoredDesk {
  const dir = deskDir(episode, false)
  const text = dir ? readText(path.join(dir, `${key}.desk.json`)) : null
  if (text === null) return { desk: null, revision: null }
  try {
    return { desk: JSON.parse(text) as AuthorsDesk, revision: sha256(text) }
  } catch {
    throw new DeskError(500, `desk/${key}.desk.json is not readable JSON. Nothing was changed; the file needs a look by hand.`)
  }
}

/** Save `next` over the revision the writer was shown. Throws DeskError on conflict or on any validation error. */
export function saveDesk(episode: DeskEpisode, key: string, next: unknown, expectedRevision: string | null): StoredDesk {
  const own = validateDesk(next)
  if (!own.valid) throw new DeskError(422, "The desk does not hold together.", { issues: own.errors })
  const current = readDesk(episode, key)
  if (current.revision !== expectedRevision) {
    throw new DeskError(409, "The desk changed since you opened it. Your text is kept; reload and save again.", {
      revision: current.revision,
      desk: current.desk,
    })
  }
  if (current.desk) {
    const change = validateDeskChange(current.desk, next)
    if (!change.valid) throw new DeskError(422, "This save would overwrite what the desk keeps.", { issues: change.errors })
  }
  const dir = deskDir(episode, true)!
  const content = `${JSON.stringify(next, null, 2)}\n`
  writeAtomic(path.join(dir, `${key}.desk.json`), content, expectedRevision)
  return { desk: next as AuthorsDesk, revision: sha256(content) }
}

/** Read, change and save, once more on a conflict. For changes the server makes itself (an agent's suggestion). */
export function updateDesk(episode: DeskEpisode, key: string, change: (desk: AuthorsDesk) => AuthorsDesk): StoredDesk {
  for (let attempt = 0; ; attempt++) {
    const current = readDesk(episode, key)
    if (!current.desk) throw new DeskError(404, `There is no desk for ${key} in ${episode.name}.`)
    try {
      return saveDesk(episode, key, change(current.desk), current.revision)
    } catch (error) {
      if (attempt === 0 && error instanceof DeskError && error.status === 409) continue
      throw error
    }
  }
}

export function readCrossing(episode: DeskEpisode, key: string): unknown | null {
  const dir = deskDir(episode, false)
  const text = dir ? readText(path.join(dir, `${key}.crossing.json`)) : null
  if (text === null) return null
  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}

/** The crossing is computed, not authored: each run replaces the last. */
export function writeCrossing(episode: DeskEpisode, key: string, crossing: unknown): void {
  const dir = deskDir(episode, true)!
  const file = path.join(dir, `${key}.crossing.json`)
  const current = readText(file)
  writeAtomic(file, `${JSON.stringify(crossing, null, 2)}\n`, current === null ? null : sha256(current))
}

export interface DeskLanding {
  /** `landed`: committed and pushed on the chronicle's main. `owed`: kept on disk, the next save lands it. */
  state: "landed" | "owed"
  sha?: string
  observed: string
}

/** What a landing says happened, for the commit's subject: who acted, and how. */
export interface DeskAct {
  /** The desk's author, whose desk this is. */
  author: string
  /** The act, said with its actor: "Guillaume saved revision 1a2b3c4d", "Mia suggested a spark". */
  act: string
}

function git(gitRoot: string, args: string[]): Promise<{ ok: boolean; out: string }> {
  return new Promise((resolve) =>
    execFile("git", ["-C", gitRoot, ...args], { timeout: 30_000 }, (error, stdout, stderr) =>
      resolve({ ok: !error, out: `${stdout}${stderr}`.trim() }),
    ),
  )
}

/**
 * Land one desk file in the chronicle's git: integrate origin, stage and commit
 * exactly that file, push main (`landPaths`, the episode door's own landing).
 * Every host then holds every revision (P6, rispec Q3). Nothing else is staged
 * or committed, and a landing that cannot be made leaves the save on disk as it
 * is; the next save lands both. Never throws.
 *
 * The shared checkout is left as it was found (review F1, F2): a landing starts
 * only on main with no merge, rebase or cherry-pick in flight, and a merge with
 * origin that conflicts is aborted rather than left with its markers.
 */
export async function landDesk(episode: DeskEpisode, key: string, what: DeskAct): Promise<DeskLanding> {
  const owed = (observed: string): DeskLanding => {
    console.warn(`[desk] landing owed for ${episode.address}/${DESK_FOLDER}/${key}.desk.json: ${observed}`)
    return { state: "owed", observed }
  }
  try {
    const gitRoot = await chronicleGitRoot(chronicleRoot())
    const file = path.relative(gitRoot, path.join(episodeDir(episode), DESK_FOLDER, `${key}.desk.json`))
    return await withChronicleLock(gitRoot, async () => {
      const preflight = await preflightChronicle(gitRoot)
      if (!preflight.ok) return owed(preflight.message ?? `the chronicle checkout is not ready (${preflight.code ?? preflight.branch})`)
      const result = await landPaths({
        gitRoot,
        paths: [file],
        subject: `ep${episode.number} desk of ${what.author}: ${what.act}`,
        body: `The Author's Desk keeps every save in the chronicle (P6, rispec Q3): ${episode.address}/${DESK_FOLDER}/${key}.desk.json, and nothing else. A save landing at the same moment may be in this commit too.\n\nRef: jgwill/Miadi#780`,
      })
      const gitDir = await git(gitRoot, ["rev-parse", "--absolute-git-dir"])
      if (gitDir.ok && fs.existsSync(path.join(gitDir.out, "MERGE_HEAD"))) {
        const abort = await git(gitRoot, ["merge", "--abort"])
        return owed(`the merge with origin/main conflicted and was aborted (${abort.ok ? "the checkout is as it was" : abort.out}); ${result.integration.observed}`)
      }
      const committed = result.commit.state === "committed" || /nothing to commit|no changes/i.test(result.commit.observed)
      if (committed && result.push.state === "pushed") {
        return { state: "landed", ...(result.commit.sha ? { sha: result.commit.sha } : {}), observed: `${result.commit.observed}; ${result.push.observed}` }
      }
      return { ...owed(`${result.integration.state}: ${result.commit.observed}; ${result.push.observed}`), ...(result.commit.sha ? { sha: result.commit.sha } : {}) }
    })
  } catch (error) {
    return owed((error as Error).message)
  }
}
