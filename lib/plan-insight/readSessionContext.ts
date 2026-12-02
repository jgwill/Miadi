/**
 * readSessionContext — reads adjacent JSONL hook files for plan-insight context.
 *
 * Graceful fallback: if files are inaccessible (common in serverless / no
 * filesystem mount), returns an empty context without throwing.
 *
 * CONTAINMENT (2026-08-13, jgwill/Miadi#607 finding 1). `session_folder`
 * arrives from a reader-tier POST body and used to reach `fs.readFile`
 * unchecked — an arbitrary-path filesystem read whose first 50 lines per file
 * were echoed back through the job GET route. Every read now goes through the
 * same discipline as `app/v/file-loader.ts`: both the configured sessiondata
 * root(s) and the requested folder pass through `fs.realpath` before they are
 * compared, because `path.resolve()` does not follow symbolic links and a
 * containment check against an unresolved path is decoration. Root resolution
 * follows the shared-ecosystem precedent in `packages/hermes-conductor/src/env.ts`:
 * `MIADI_SESSIONDATA_ROOT` when set, else `/src/_sessiondata`.
 */

import { promises as fs } from "fs"
import { isAbsolute, join, relative, resolve, sep } from "path"

export interface SessionContext {
  /** Lines from _claude_user_inputs.jsonl, newest last */
  userInputs: string[]
  /** Lines from hooks.jsonl if present */
  hookLines: string[]
  /** Total lines read across all context files */
  totalLines: number
  /** Which files were found and read */
  filesRead: string[]
  /** Files that could not be read (access errors or containment refusal) */
  filesSkipped: string[]
}

const CONTEXT_FILES = [
  "_claude_user_inputs.jsonl",
  "hooks.jsonl",
  "context.jsonl",
]

const MAX_LINES_PER_FILE = 50

/**
 * Default sessiondata root — the same default the claude hooks write to and
 * hermes-conductor resolves (`/src` is a symlink to `/a/src` on this host, so
 * realpath unifies both spellings).
 */
const DEFAULT_SESSIONDATA_ROOT = "/src/_sessiondata"

/**
 * The sessiondata root(s) reads are contained to. `MIADI_SESSIONDATA_ROOT`
 * replaces the default when set — the same precedence hermes-conductor and
 * hooks-core honor — so a redirected deployment stays contained to its own
 * root rather than the default one.
 */
export function sessiondataRoots(env: NodeJS.ProcessEnv = process.env): string[] {
  const shared = env.MIADI_SESSIONDATA_ROOT
  if (typeof shared === "string" && shared.trim().length > 0) return [shared.trim()]
  return [DEFAULT_SESSIONDATA_ROOT]
}

/** Resolve through symlinks; null when the path does not exist. */
async function realOrNull(target: string): Promise<string | null> {
  try {
    return await fs.realpath(target)
  } catch {
    return null
  }
}

/**
 * Prefix check on two already-resolved paths. Compares against `root + sep` so
 * a sibling whose name merely begins with the root's name is not admitted.
 */
function withinResolved(target: string, root: string): boolean {
  return target === root || target.startsWith(root + sep)
}

/**
 * Lexical containment: resolve THEN prefix-check with `path.relative`, and a
 * leading `..` segment (or an absolute remainder) means outside. Symlink-blind
 * by construction — only ever used when the path does not exist yet, and the
 * read side re-checks with realpath before any byte is read.
 */
function withinLexical(target: string, root: string): boolean {
  const rel = relative(resolve(root), resolve(target))
  return rel === "" || (rel !== ".." && !rel.startsWith(".." + sep) && !isAbsolute(rel))
}

/** True when an already-realpath'd path sits inside a realpath'd sessiondata root. */
async function isWithinSessiondataRoots(resolvedPath: string): Promise<boolean> {
  for (const root of sessiondataRoots()) {
    const realRoot = await realOrNull(root)
    if (realRoot === null || realRoot.length <= 1) continue
    if (withinResolved(resolvedPath, realRoot)) return true
  }
  return false
}

/**
 * The real path of `sessionFolder` when it genuinely lives inside a sessiondata
 * root — symlinks followed on both sides — or null. Null covers three cases the
 * caller must treat identically: not absolute, does not exist, or resolves
 * outside every root (including a symlink planted inside a root that points out).
 */
export async function containedSessionFolderRealPath(sessionFolder: string): Promise<string | null> {
  if (typeof sessionFolder !== "string" || !isAbsolute(sessionFolder)) return null
  const realTarget = await realOrNull(sessionFolder)
  if (realTarget === null) return null
  return (await isWithinSessiondataRoots(realTarget)) ? realTarget : null
}

/**
 * POST-time acceptance check for `session_folder` — the 400 gate.
 *
 *  - A folder that exists is judged by where it REALLY points: realpath
 *    containment, symlink-escape safe. An existing path outside the root(s) is
 *    refused even when it is lexically inside one.
 *  - A folder that does not exist (serverless deployment with no filesystem
 *    mount, or a session folder not yet created) is judged lexically, which
 *    still refuses `..` traversal and absolute paths outside the root(s).
 *    `readSessionContext` independently re-checks with realpath before any
 *    read, so acceptance here never reads a byte by itself.
 */
export async function isAcceptableSessionFolder(sessionFolder: unknown): Promise<boolean> {
  if (typeof sessionFolder !== "string" || sessionFolder.trim().length === 0) return false
  if (!isAbsolute(sessionFolder)) return false

  const realTarget = await realOrNull(sessionFolder)
  if (realTarget !== null) {
    return isWithinSessiondataRoots(realTarget)
  }
  for (const root of sessiondataRoots()) {
    if (withinLexical(sessionFolder, root)) return true
  }
  return false
}

/**
 * Attempt to read one JSONL file, returning up to maxLines lines.
 * Returns null if the file does not exist, cannot be read, or — symlinks
 * followed — does not itself sit inside a sessiondata root. The per-file check
 * matters because session folders legitimately contain agent-written symlinks;
 * a context file that is really a link out of the root is skipped, not read.
 */
async function tryReadJsonl(filePath: string, maxLines: number): Promise<string[] | null> {
  try {
    const realFile = await fs.realpath(filePath)
    if (!(await isWithinSessiondataRoots(realFile))) return null
    const content = await fs.readFile(realFile, "utf8")
    const lines = content
      .split("\n")
      .map((l) => l.trim())
      .filter((l) => l.length > 0)
    return lines.slice(-maxLines)
  } catch {
    return null
  }
}

/**
 * Read session context from `session_folder`.
 * Never throws — all errors produce graceful fallback. Nothing outside the
 * sessiondata root(s) is ever opened: containment is checked before the first
 * read, and a refused folder produces the same empty context a missing one does.
 */
export async function readSessionContext(sessionFolder: string): Promise<SessionContext> {
  const ctx: SessionContext = {
    userInputs: [],
    hookLines: [],
    totalLines: 0,
    filesRead: [],
    filesSkipped: [],
  }

  if (!sessionFolder) return ctx

  const realFolder = await containedSessionFolderRealPath(sessionFolder)
  if (realFolder === null) {
    ctx.filesSkipped.push(...CONTEXT_FILES)
    return ctx
  }

  for (const fileName of CONTEXT_FILES) {
    const filePath = join(/*turbopackIgnore: true*/ realFolder, fileName)
    const lines = await tryReadJsonl(filePath, MAX_LINES_PER_FILE)

    if (lines === null) {
      ctx.filesSkipped.push(fileName)
      continue
    }

    ctx.filesRead.push(fileName)
    ctx.totalLines += lines.length

    if (fileName === "_claude_user_inputs.jsonl") {
      ctx.userInputs = lines
    } else {
      ctx.hookLines.push(...lines)
    }
  }

  return ctx
}
