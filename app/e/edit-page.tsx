import fs from "node:fs/promises"
import type { ReactNode } from "react"
import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import Link from "next/link"
import { EpisodePathError } from "@miadi/episode-vessel"
import type { FileMode } from "@miadi/episode-ui"
import { IDENTITY_COOKIE, identityFromToken, may, type Identity } from "@/lib/identity"
import { signInHref } from "@/lib/community/return-path"
import { EDIT_PERMISSION, resolveEditable } from "./file-editor"
import { FileEditor } from "./editor"

/**
 * /e — the editing door onto what /v shows (jgwill/Miadi#710).
 *
 * Same addresses as /v (`?p=`, `?path=`, `/e/<abs>`), same roots, a directory
 * opens its index.html. A visitor who is not signed in is sent to sign in and
 * brought back here (jgwill/Miadi#709). A signed-in person without
 * `miadi_edit_file` is told so and offered the page in /v. The API route is the
 * authority; this page only decides what to offer.
 */
export async function EditFilePage({ requestedPath, mode }: { requestedPath?: string; mode?: string }) {
  const address = requestedPath ? `/e?p=${encodeURIComponent(requestedPath)}` : "/e"

  const token = (await cookies()).get(IDENTITY_COOKIE)?.value
  let identity: Identity | null = null
  let wheelDown = false
  if (token) {
    try {
      identity = await identityFromToken(token)
    } catch {
      wheelDown = true
    }
  }
  if (!identity && !wheelDown) redirect(signInHref(address))

  const permitted = identity ? await may(identity, EDIT_PERMISSION) : false
  const viewHref = requestedPath ? `/v?p=${encodeURIComponent(requestedPath)}` : "/v"

  let body: ReactNode
  if (wheelDown) {
    body = <Note tone="error">The wheel that holds who you are did not answer. Try again in a moment.</Note>
  } else if (!permitted) {
    body = (
      <Note tone="error">
        Your role ({identity!.person.role}) does not carry <code className="font-mono">{EDIT_PERMISSION}</code>. An admin
        can give it to you in /admin, under your additional permissions.{" "}
        <Link href={viewHref} className="underline">
          Read it in /v
        </Link>
        .
      </Note>
    )
  } else if (!requestedPath) {
    body = (
      <Note>
        Pass a file path with <code className="font-mono">?p=</code> or place it after{" "}
        <code className="font-mono">/e/</code>. The same files /v shows can be edited here.
      </Note>
    )
  } else {
    try {
      const filePath = await resolveEditable(requestedPath)
      const stat = await fs.stat(filePath)
      body = (
        <div className="mx-auto max-w-6xl px-4 py-4">
          <FileEditor
            filePath={filePath}
            size={stat.size}
            modifiedAt={stat.mtime.toISOString()}
            mode={mode === "preview" || mode === "source" ? (mode as FileMode) : undefined}
          />
        </div>
      )
    } catch (error) {
      const message = error instanceof EpisodePathError ? error.message : "The requested file could not be opened."
      body = <Note tone="error">{message}</Note>
    }
  }

  return (
    <main className="min-h-screen bg-white text-gray-950 dark:bg-gray-950 dark:text-gray-50">
      <form
        className="flex flex-wrap items-center gap-3 border-b border-gray-200 bg-gray-50 px-4 py-3 dark:border-gray-800 dark:bg-gray-900"
        action="/e"
      >
        <span className="rounded bg-amber-500 px-2 py-1 font-mono text-xs font-semibold text-gray-950">/e</span>
        <label htmlFor="path" className="sr-only">
          File path
        </label>
        <input
          id="path"
          name="p"
          defaultValue={requestedPath ?? ""}
          placeholder="/absolute/path/to/notes.md"
          className="min-w-0 flex-1 rounded-md border border-gray-300 bg-white px-3 py-2 font-mono text-sm text-gray-950 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-200 dark:border-gray-700 dark:bg-gray-950 dark:text-gray-50 dark:focus:border-blue-400 dark:focus:ring-blue-950"
        />
        <button
          type="submit"
          className="rounded-md bg-gray-900 px-3 py-2 text-sm font-medium text-white hover:bg-gray-800 dark:bg-gray-100 dark:text-gray-950 dark:hover:bg-gray-200"
        >
          Open
        </button>
        <Link
          href={viewHref}
          className="rounded-md border border-gray-300 px-3 py-2 text-sm font-medium hover:bg-gray-100 dark:border-gray-700 dark:hover:bg-gray-800"
        >
          View
        </Link>
        {identity && (
          <span className="text-xs text-gray-600 dark:text-gray-400">Editing as {identity.person.name}</span>
        )}
      </form>
      {body}
    </main>
  )
}

function Note({ children, tone }: { children: ReactNode; tone?: "error" }) {
  return (
    <section
      className={`mx-auto max-w-3xl px-4 py-12 text-sm ${
        tone === "error" ? "text-red-700 dark:text-red-300" : "text-gray-600 dark:text-gray-400"
      }`}
    >
      {children}
    </section>
  )
}
