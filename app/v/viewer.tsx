import path from "node:path"
import { MarkdownContent } from "@/app/components/markdown-content"
import { loadViewFile } from "./file-loader"
import { rewriteFileLinksInHtml } from "./rewrite-file-links"

export async function ViewFilePage({ requestedPath }: { requestedPath?: string }) {
  const file = await loadViewFile(requestedPath)

  return (
    <main className="min-h-screen bg-white text-gray-950 dark:bg-gray-950 dark:text-gray-50">
      <form
        className="flex items-center gap-3 border-b border-gray-200 bg-gray-50 px-4 py-3 dark:border-gray-800 dark:bg-gray-900"
        action="/v"
      >
        <span className="rounded bg-gray-900 px-2 py-1 font-mono text-xs font-semibold text-white dark:bg-gray-100 dark:text-gray-950">
          /v
        </span>
        <label htmlFor="path" className="sr-only">
          File path
        </label>
        <input
          id="path"
          name="p"
          defaultValue={requestedPath ?? ""}
          placeholder="/absolute/path/to/page.html"
          className="min-w-0 flex-1 rounded-md border border-gray-300 bg-white px-3 py-2 font-mono text-sm text-gray-950 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-200 dark:border-gray-700 dark:bg-gray-950 dark:text-gray-50 dark:focus:border-blue-400 dark:focus:ring-blue-950"
        />
        <button
          type="submit"
          className="rounded-md bg-gray-900 px-3 py-2 text-sm font-medium text-white hover:bg-gray-800 dark:bg-gray-100 dark:text-gray-950 dark:hover:bg-gray-200"
        >
          View
        </button>
      </form>

      {file.kind === "empty" ? (
        <section className="mx-auto max-w-3xl px-4 py-12 text-sm text-gray-600 dark:text-gray-400">
          Pass a local file path with <code className="font-mono">?p=</code> or place it after{" "}
          <code className="font-mono">/v/</code>.
        </section>
      ) : file.kind === "error" ? (
        <section className="mx-auto max-w-3xl px-4 py-12 text-sm text-red-700 dark:text-red-300">
          {file.message}
        </section>
      ) : file.kind === "html" ? (
        <iframe
          title={path.basename(file.filePath)}
          srcDoc={rewriteFileLinksInHtml(file.content)}
          className="h-[calc(100vh-58px)] w-full border-0 bg-white"
          sandbox="allow-forms allow-modals allow-popups allow-same-origin allow-scripts allow-top-navigation-by-user-activation"
        />
      ) : (
        <article className="mx-auto max-w-5xl px-4 py-8">
          <MarkdownContent content={file.content} />
        </article>
      )}
    </main>
  )
}
