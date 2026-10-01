/**
 * The /e side of a view root: read a file with its revision, write it back
 * behind that revision. jgwill/Miadi#710.
 *
 * WHAT IT MAY TOUCH. Exactly what /v may show, and less. The path goes through
 * the viewer's own `isPathContained` (realpath on both sides, so a symlink
 * inside a root cannot reach outside it) and `resolveDirectoryIndex`, so the
 * two doors cannot drift apart. On top of that, because this one writes:
 *   - no path segment may begin with "." — neither the requested path nor the
 *     real one — which keeps .git, .claude, .env and every dotfile out of
 *     reach, the same refusal /v/asset makes;
 *   - existing files only: nothing is created, renamed or deleted here;
 *   - the viewer's extensions only (.md, .markdown, .html, .htm), 512 KiB at
 *     most, the vessel's limit.
 *
 * HOW IT WRITES. The same revision rule as `@miadi/episode-vessel`: a save
 * carries the sha256 it was read at, and when the file moved since, nothing is
 * written and the conflict says what is on disk now. When this process owns
 * the file, the write is a sibling temp file and a rename, so a reader never
 * sees half a file. When someone else owns it (the passages repository belongs
 * to jgi, and the service runs as mia), a rename would hand the file to mia and
 * take its group with it; there the content is written in place instead, so
 * owner, group and mode stay as they were.
 */

import fs from "node:fs/promises"
import path from "node:path"
import {
  EpisodeConflictError,
  EpisodePathError,
  revisionOf,
  type FileRevision,
} from "@miadi/episode-vessel"
import { isPathContained, resolveDirectoryIndex } from "@/app/v/file-loader"

export const EDIT_PERMISSION = "miadi_edit_file"
export const MAX_EDIT_BYTES = 512 * 1024
const EDITABLE_EXTENSIONS = new Set([".md", ".markdown", ".html", ".htm"])

export interface EditableText {
  /** The real path on disk, symlinks resolved. */
  filePath: string
  content: string
  contentType: string
  size: number
  revision: FileRevision
}

function hasDotSegment(target: string): boolean {
  return target.split(path.sep).some((segment) => segment.startsWith(".") || segment.includes("\0"))
}

/**
 * The real path of an editable file, or an `EpisodePathError` saying why not.
 * The codes map onto HTTP in the route: OUTSIDE 403, ENOENT 404, the rest 400/415.
 */
export async function resolveEditable(requestedPath: string | undefined | null): Promise<string> {
  if (!requestedPath || !requestedPath.trim()) throw new EpisodePathError("Name a file with ?p=", "NO_PATH")
  if (!path.isAbsolute(requestedPath)) throw new EpisodePathError("The path must be absolute", "NOT_ABSOLUTE")
  const requested = path.resolve(requestedPath)
  if (hasDotSegment(requested)) {
    throw new EpisodePathError("Paths with a dot-prefixed segment cannot be edited", "DOT_SEGMENT")
  }
  // Containment first, before anything is stat'd, as the viewer does.
  if (!(await isPathContained(requested))) {
    throw new EpisodePathError("The requested path is outside the directories this editor may write", "OUTSIDE")
  }
  const target = (await resolveDirectoryIndex(requested)) ?? requested
  const real = await fs.realpath(target).catch(() => null)
  if (!real) throw new EpisodePathError("The requested file does not exist", "ENOENT")
  if (hasDotSegment(real)) {
    throw new EpisodePathError("Paths with a dot-prefixed segment cannot be edited", "DOT_SEGMENT")
  }
  if (!EDITABLE_EXTENSIONS.has(path.extname(real).toLowerCase())) {
    throw new EpisodePathError("Only .md, .markdown, .html and .htm files can be edited", "NOT_EDITABLE")
  }
  const stat = await fs.stat(real)
  if (!stat.isFile()) throw new EpisodePathError("The requested path is not a file", "NOT_FILE")
  if (stat.size > MAX_EDIT_BYTES) throw new EpisodePathError("The file is larger than 512 KiB", "TOO_LARGE")
  return real
}

export async function readEditable(requestedPath: string | undefined | null): Promise<EditableText> {
  const filePath = await resolveEditable(requestedPath)
  const content = await fs.readFile(filePath, "utf8")
  const stat = await fs.stat(filePath)
  return {
    filePath,
    content,
    contentType: path.extname(filePath).toLowerCase(),
    size: stat.size,
    revision: revisionOf(content, stat),
  }
}

export async function writeEditable(
  requestedPath: string | undefined | null,
  content: unknown,
  expectedRevision: unknown,
): Promise<EditableText> {
  if (typeof content !== "string") throw new EpisodePathError("The content must be text", "NOT_TEXT")
  if (Buffer.byteLength(content, "utf8") > MAX_EDIT_BYTES) {
    throw new EpisodePathError("The content must be 512 KiB or smaller", "TOO_LARGE")
  }
  if (typeof expectedRevision !== "string" || !/^[0-9a-f]{64}$/i.test(expectedRevision)) {
    throw new EpisodePathError("A valid expected file revision is required", "NO_REVISION")
  }

  const filePath = await resolveEditable(requestedPath)
  const current = await readEditable(filePath)
  if (current.revision.sha256 !== expectedRevision.toLowerCase()) {
    throw new EpisodeConflictError(
      "This file changed on disk. Your draft was preserved; reload before saving.",
      current.revision,
    )
  }

  const stat = await fs.stat(filePath)
  const ownedHere = typeof process.getuid === "function" && stat.uid === process.getuid()
  if (ownedHere) {
    const temporary = path.join(path.dirname(filePath), `.${path.basename(filePath)}-${process.pid}-${Date.now()}.tmp`)
    try {
      await fs.writeFile(temporary, content, { encoding: "utf8", flag: "wx", mode: stat.mode & 0o777 })
      await assertUnchanged(filePath, current.revision)
      await fs.rename(temporary, filePath)
    } finally {
      await fs.rm(temporary, { force: true })
    }
  } else {
    await assertUnchanged(filePath, current.revision)
    await fs.writeFile(filePath, content, { encoding: "utf8" })
  }
  return readEditable(filePath)
}

async function assertUnchanged(filePath: string, revision: FileRevision): Promise<void> {
  const latest = await fs.readFile(filePath, "utf8")
  const latestRevision = revisionOf(latest, await fs.stat(filePath))
  if (latestRevision.sha256 !== revision.sha256) {
    throw new EpisodeConflictError(
      "This file changed while saving. Your draft was preserved; reload before saving.",
      latestRevision,
    )
  }
}
