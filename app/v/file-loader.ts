import fs from "node:fs/promises"
import path from "node:path"

export type ViewFile =
  | { kind: "empty" }
  | { kind: "error"; message: string; status: number }
  | { kind: "html" | "markdown"; filePath: string; content: string }

const SUPPORTED_EXTENSIONS = new Set([".html", ".htm", ".md", ".markdown"])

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
