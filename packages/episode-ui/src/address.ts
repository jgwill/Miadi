/**
 * The open file as the page's address: `?file=<path>&mode=preview|source`.
 *
 * A reload, a shared link and Back all land on the same file because the
 * address carries it. These functions are that rule, with no framework: read a
 * selection from a query string, and write one into an address. Miadi's room
 * and eury's room each wrote them by hand; `useEpisodeFilesAddress` is the
 * React form.
 */

import type { EpisodeFileSelection, FileMode } from "./episode-files.js"

export const FILE_PARAM = "file"
export const MODE_PARAM = "mode"

const isMode = (value: string | null): value is FileMode => value === "preview" || value === "source"

/** The selection a query string names (`?file=&mode=`), or null when it names none. A mode it does not know is dropped. */
export function selectionFromSearch(search: string | URLSearchParams): EpisodeFileSelection | null {
  const params = typeof search === "string" ? new URLSearchParams(search) : search
  const path = params.get(FILE_PARAM)
  if (!path) return null
  const mode = params.get(MODE_PARAM)
  return isMode(mode) ? { path, mode } : { path }
}

/**
 * `href` with the selection written into its query, every other parameter and
 * the fragment kept. `null` removes the file and its mode. An absolute `href`
 * comes back absolute; a relative one (`/episodes/551?x=1`) comes back as
 * path, query and fragment.
 */
export function addressWithSelection(href: string, selection: EpisodeFileSelection | null): string {
  const absolute = /^[a-z][a-z0-9+.-]*:/i.test(href)
  // A relative href is read against a base of no scheme a browser fetches.
  const url = new URL(href, "address:/")
  if (selection) url.searchParams.set(FILE_PARAM, selection.path)
  else url.searchParams.delete(FILE_PARAM)
  if (selection?.mode) url.searchParams.set(MODE_PARAM, selection.mode)
  else url.searchParams.delete(MODE_PARAM)
  return absolute ? url.href : `${url.pathname}${url.search}${url.hash}`
}

/**
 * Write the selection into the browser's address: a new history entry when
 * `push` (a person opened another file), otherwise a replacement. Nothing is
 * written when the address already says it.
 */
export function writeSelectionToAddress(selection: EpisodeFileSelection | null, { push }: { push: boolean }): void {
  if (typeof window === "undefined") return
  const next = addressWithSelection(window.location.href, selection)
  if (next === window.location.href) return
  // `null` state, as Next.js's app router documents for its own pushState sync.
  if (push) window.history.pushState(null, "", next)
  else window.history.replaceState(null, "", next)
}
