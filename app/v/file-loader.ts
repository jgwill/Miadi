import fs from "node:fs/promises"
import fsSync from "node:fs"
import path from "node:path"

export type ViewFile =
  | { kind: "empty" }
  | { kind: "error"; message: string; status: number }
  | { kind: "html" | "markdown"; filePath: string; content: string }

const SUPPORTED_EXTENSIONS = new Set([".html", ".htm", ".md", ".markdown"])

// Roots this viewer may read from.
//
// WHY: `path.resolve()` on caller input with only an extension allowlist is an
// arbitrary file read. Verified 2026-07-29 from the open internet through the
// ngrok tunnel, before this containment existed:
//
//   GET /api/v/raw?p=/etc/claude-code/CLAUDE.md    → 200
//   GET /api/v/raw?p=/a/src/CLAUDE.local.md        → 200
//   GET /api/v/raw?p=/home/mia/.claude/CLAUDE.md   → 200
//
// Every .md and .html file on the host, readable by anyone holding the URL —
// private project instructions and a steering seat's own constitution among
// them. The extension allowlist bounded it (.env and .bashrc returned 415) so
// it was disclosure rather than credential theft, which is exactly why it went
// unnoticed: it never looked like a breach, only like a file viewer.
//
// AND THE LIST ALONE IS NOT ENOUGH. `path.resolve()` does not follow symbolic
// links, so a containment check that compares resolved strings is escapable from
// inside a permitted root. Proven the same day, against the first version of this
// very function:
//
//   ln -s /etc/claude-code/CLAUDE.md <repo>/tmp/probe-escape.md
//   GET /api/v/raw?p=<repo>/tmp/probe-escape.md   → 200
//
// So both the roots and the requested path go through `fs.realpath` before they
// are compared. An allowlist compared against an unresolved path is decoration.
//
// Roots are configured in config/view-roots.json — add one there, with a reason,
// rather than widening anything here. MIADI_VIEW_ROOTS (colon-separated absolute
// paths) replaces the file entirely for a single deployment; it does not append.

type ViewRootsConfig = { roots?: Array<{ path?: string }> }

function configuredRoots(): string[] {
  const override = process.env.MIADI_VIEW_ROOTS
  if (override && override.trim()) {
    return override.split(":").map((r) => r.trim()).filter(Boolean)
  }
  try {
    const raw = fsSync.readFileSync(path.join(process.cwd(), "config", "view-roots.json"), "utf8")
    const parsed = JSON.parse(raw) as ViewRootsConfig
    const roots = (parsed.roots ?? [])
      .map((entry) => entry?.path)
      .filter((p): p is string => typeof p === "string" && p.startsWith("/"))
    // The repository's own directory is admitted implicitly so the viewer keeps
    // serving the docs it exists for, and so the config file never has to name a
    // path someone might later widen to a parent.
    //
    // The inquiry artefact store is admitted from the environment rather than
    // hardcoded, because it is mid-rename: MIADI_INQUIRY_ROOT is the planned
    // replacement and INQUIRY_ROOT is what the shell currently exports. Reading
    // the new name first means the config needs no edit on the day it lands.
    const inquiry = process.env.MIADI_INQUIRY_ROOT || process.env.INQUIRY_ROOT
    const envRoots = inquiry && inquiry.startsWith("/") ? [inquiry] : []
    return [process.cwd(), ...envRoots, ...roots]
  } catch {
    // Fail closed to the repository only. A missing or malformed config must
    // never widen access — it narrows it.
    return [process.cwd()]
  }
}

/** Resolve through symlinks; returns null when the path does not exist. */
async function realOrNull(target: string): Promise<string | null> {
  try {
    return await fs.realpath(target)
  } catch {
    return null
  }
}

/**
 * True when `filePath` genuinely lives inside a permitted root, symlinks
 * followed on both sides. Compares against `root + path.sep` so a sibling
 * directory whose name merely begins with a root's name (`/a/src/Miadi-evil`
 * against `/a/src/Miadi`) is not admitted.
 */
export async function isPathContained(filePath: string): Promise<boolean> {
  const realFile = await realOrNull(filePath)
  if (realFile === null) return false

  for (const configured of configuredRoots()) {
    const realRoot = await realOrNull(configured)
    if (realRoot === null || realRoot.length <= 1) continue
    if (realFile === realRoot || realFile.startsWith(realRoot + path.sep)) return true
  }
  return false
}

/**
 * When `target` is a directory holding an index.html, returns that file. The
 * index is re-checked for containment because a directory inside a root can
 * hold a symlinked index pointing outside it.
 */
export async function resolveDirectoryIndex(target: string): Promise<string | null> {
  try {
    const stats = await fs.stat(target)
    if (!stats.isDirectory()) return null
  } catch {
    return null
  }
  const index = path.join(target, "index.html")
  if (!(await isPathContained(index))) return null
  return index
}

export async function loadViewFile(requestedPath: string | undefined): Promise<ViewFile> {
  if (!requestedPath) {
    return { kind: "empty" }
  }

  const requested = path.resolve(requestedPath)

  // Containment is checked before the file is touched, so a refusal cannot be
  // told apart from a miss by timing, and nothing outside a root is ever stat'd.
  // It runs BEFORE the extension check as well: a path outside every root should
  // answer "outside" whatever it is named, and a directory has no extension to
  // check until we know we are allowed to look inside it.
  if (!(await isPathContained(requested))) {
    return {
      kind: "error",
      message: "The requested path is outside the directories this viewer may read.",
      status: 403,
    }
  }

  // A directory opens its index.html, so /v/<dir> is the same door as
  // /v/<dir>/index.html — the way a published page is normally addressed.
  const filePath = (await resolveDirectoryIndex(requested)) ?? requested
  const extension = path.extname(filePath).toLowerCase()

  if (!SUPPORTED_EXTENSIONS.has(extension)) {
    return {
      kind: "error",
      message: "Only .html, .htm, .md, and .markdown files can be viewed.",
      status: 415,
    }
  }

  try {
    const stats = await fs.stat(/*turbopackIgnore: true*/ filePath)

    if (!stats.isFile()) {
      return { kind: "error", message: "The requested path is not a file.", status: 400 }
    }

    const content = await fs.readFile(/*turbopackIgnore: true*/ filePath, "utf8")
    const kind = extension === ".html" || extension === ".htm" ? "html" : "markdown"

    return { kind, filePath, content }
  } catch (error) {
    const code = error && typeof error === "object" && "code" in error ? error.code : null
    const message = code === "ENOENT" ? "The requested file does not exist." : "The requested file could not be read."
    const status = code === "ENOENT" ? 404 : 500

    return { kind: "error", message, status }
  }
}
