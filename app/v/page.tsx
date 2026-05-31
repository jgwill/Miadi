import fs from "node:fs/promises"
import path from "node:path"
import { MarkdownContent } from "@/app/components/markdown-content"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

type ViewSearchParams = Promise<{
  p?: string | string[]
  path?: string | string[]
}>

type ViewFile =
  | { kind: "empty" }
  | { kind: "error"; message: string }
  | { kind: "html" | "markdown"; filePath: string; content: string }

const SUPPORTED_EXTENSIONS = new Set([".html", ".htm", ".md", ".markdown"])

function firstParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value
}

async function loadViewFile(requestedPath: string | undefined): Promise<ViewFile> {
  if (!requestedPath) {
    return { kind: "empty" }
  }

  const filePath = path.resolve(requestedPath)
  const extension = path.extname(filePath).toLowerCase()

  if (!SUPPORTED_EXTENSIONS.has(extension)) {
    return { kind: "error", message: "Only .html, .htm, .md, and .markdown files can be viewed." }
  }

  try {
    const stats = await fs.stat(filePath)

    if (!stats.isFile()) {
      return { kind: "error", message: "The requested path is not a file." }
    }

    const content = await fs.readFile(filePath, "utf8")
    const kind = extension === ".html" || extension === ".htm" ? "html" : "markdown"

    return { kind, filePath, content }
  } catch (error) {
    const code = error && typeof error === "object" && "code" in error ? error.code : null
    const message = code === "ENOENT" ? "The requested file does not exist." : "The requested file could not be read."

    return { kind: "error", message }
  }
}

export default async function ViewPage({ searchParams }: { searchParams: ViewSearchParams }) {
  const params = await searchParams
  const requestedPath = firstParam(params.p) ?? firstParam(params.path)
  const file = await loadViewFile(requestedPath)

  return (
    <main className="min-h-screen bg-white text-gray-950 dark:bg-gray-950 dark:text-gray-50">
      <form className="border-b border-gray-200 bg-gray-50 px-4 py-3 dark:border-gray-800 dark:bg-gray-900">
        <label htmlFor="path" className="sr-only">
          File path
        </label>
        <input
          id="path"
          name="p"
          defaultValue={requestedPath ?? ""}
          placeholder="/absolute/path/to/page.html"
          className="w-full rounded-md border border-gray-300 bg-white px-3 py-2 font-mono text-sm text-gray-950 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-200 dark:border-gray-700 dark:bg-gray-950 dark:text-gray-50 dark:focus:border-blue-400 dark:focus:ring-blue-950"
        />
      </form>

      {file.kind === "empty" ? (
        <section className="mx-auto max-w-3xl px-4 py-12 text-sm text-gray-600 dark:text-gray-400">
          Pass a local file path with <code className="font-mono">?p=</code> to view HTML or render Markdown.
        </section>
      ) : file.kind === "error" ? (
        <section className="mx-auto max-w-3xl px-4 py-12 text-sm text-red-700 dark:text-red-300">
          {file.message}
        </section>
      ) : file.kind === "html" ? (
        <iframe
          title={path.basename(file.filePath)}
          srcDoc={file.content}
          className="h-[calc(100vh-58px)] w-full border-0 bg-white"
          sandbox="allow-forms allow-modals allow-popups allow-same-origin allow-scripts"
        />
      ) : (
        <article className="mx-auto max-w-5xl px-4 py-8">
          <MarkdownContent content={file.content} />
        </article>
      )}
    </main>
  )
}
