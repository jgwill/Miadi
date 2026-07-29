import fs from "node:fs/promises"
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
// Override with MIADI_VIEW_ROOTS (colon-separated absolute paths) rather than
// widening this list in code.
const DEFAULT_VIEW_ROOTS = [
  process.cwd(),
  "/srv/miadi/episodes",
]

function viewRoots(): string[] {
  const configured = process.env.MIADI_VIEW_ROOTS
  const raw = configured && configured.trim() ? configured.split(":") : DEFAULT_VIEW_ROOTS
  return raw.map((r) => path.resolve(r.trim())).filter((r) => r.length > 1)
}

/**
 * True when `filePath` sits inside one of the permitted roots. Compares against
 * `root + path.sep` so a sibling directory whose name merely starts with the
 * root's name (`/a/src/Miadi-evil` against `/a/src/Miadi`) is not admitted.
 */
function isContained(filePath: string): boolean {
  return viewRoots().some((root) => filePath === root || filePath.startsWith(root + path.sep))
}

export async function loadViewFile(requestedPath: string | undefined): Promise<ViewFile> {
  if (!requestedPath) {
    return { kind: "empty" }
  }

  const filePath = path.resolve(requestedPath)
  const extension = path.extname(filePath).toLowerCase()

  if (!SUPPORTED_EXTENSIONS.has(extension)) {
    return {
      kind: "error",
      message: "Only .html, .htm, .md, and .markdown files can be viewed.",
      status: 415,
    }
  }

  // Containment is checked before the file is touched, so a refusal cannot be
  // told apart from a miss by timing, and nothing outside a root is ever stat'd.
  if (!isContained(filePath)) {
    return {
      kind: "error",
      message: "The requested path is outside the directories this viewer may read.",
      status: 403,
    }
  }

  try {
    const stats = await fs.stat(filePath)

    if (!stats.isFile()) {
      return { kind: "error", message: "The requested path is not a file.", status: 400 }
    }

    const content = await fs.readFile(filePath, "utf8")
    const kind = extension === ".html" || extension === ".htm" ? "html" : "markdown"

    return { kind, filePath, content }
  } catch (error) {
    const code = error && typeof error === "object" && "code" in error ? error.code : null
    const message = code === "ENOENT" ? "The requested file does not exist." : "The requested file could not be read."
    const status = code === "ENOENT" ? 404 : 500

    return { kind: "error", message, status }
  }
}
