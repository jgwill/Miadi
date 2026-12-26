/**
 * The book of a film: where it is kept, and how a page draws it (jgwill/Miadi#1309, rispecs/film-companion/04-viewer.spec.md).
 *
 * A book is one HTML file with scripts, made for one exact file of a film. So it is kept under that file's SHA-256,
 * outside the episode: `<MIADI_FILM_BOOKS_DIR>/<sha256>/book.html`. When another version of the film comes in force,
 * the book of the earlier one is not shown beside it. `scripts/ops/film-book.mjs` puts a book there. Taking the file
 * away closes its page.
 *
 * Its bytes never answer at an address of Miadi. The page puts them inside itself, in a frame with an origin of its
 * own, which has no cookie, no storage and no way to read Miadi with the reader's sign-in.
 */

import fs from "node:fs/promises"
import path from "node:path"
import { phonePageFrameHeaders } from "./phone-page-frame.mjs"

/** The largest book a page draws. The first one is 200 kB. */
export const FILM_BOOK_MAX_BYTES = 3 * 1024 * 1024

/**
 * What the frame may do: run the book's scripts, and open a link in a tab of its own when the reader presses it. That
 * tab is an ordinary one, so the film finds the reader's sign-in there. Never `allow-same-origin`: with it, a script of
 * the book could take the frame's limits away.
 */
export const FILM_BOOK_SANDBOX = "allow-scripts allow-popups allow-popups-to-escape-sandbox"

/** What the book's own document may ask for: nothing from any address, and no text evaluated as code. */
export const FILM_BOOK_POLICY = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; font-src data:; base-uri 'none'; form-action 'none'"

const SHA256 = /^[0-9a-f]{64}$/

/** @param {Record<string, string | undefined>} env */
export function filmBooksDir(env = process.env) {
  return env.MIADI_FILM_BOOKS_DIR || "/srv/miadi/factory/film-books"
}

/**
 * The file of the book made for this file of a film.
 * @param {string} sha256 the film's
 */
export function filmBookFile(sha256, env = process.env) {
  if (!SHA256.test(sha256)) throw new Error("A film's book is kept by the SHA-256 of its film.")
  return path.join(/*turbopackIgnore: true*/ filmBooksDir(env), sha256, "book.html")
}

/** @param {string} sha256 @returns {Promise<boolean>} */
export async function hasFilmBook(sha256) {
  const stat = await fs.lstat(/*turbopackIgnore: true*/ filmBookFile(sha256)).catch(() => null)
  return Boolean(stat?.isFile() && stat.size > 0 && stat.size <= FILM_BOOK_MAX_BYTES)
}

/** @param {string} sha256 @returns {Promise<string | null>} */
export async function readFilmBook(sha256) {
  if (!(await hasFilmBook(sha256))) return null
  return fs.readFile(/*turbopackIgnore: true*/ filmBookFile(sha256), "utf8").catch(() => null)
}

/**
 * The address of a film's page in the Chronicle, and its book's under it.
 * @param {number} episode @param {string} name
 */
export function filmPagePath(episode, name) {
  return `/chronicle/film/${episode}/${name}`
}
/** @param {number} episode @param {string} name */
export function filmBookPath(episode, name) {
  return `${filmPagePath(episode, name)}/book`
}

const UNESCAPED = { "&quot;": '"', "&#39;": "'", "&lt;": "<", "&gt;": ">", "&amp;": "&" }

/**
 * The SHA-256 of the film a book says it was made for, from the `companion-data` its builder writes in it, or null.
 * @param {string} html @returns {string | null}
 */
export function filmOfBook(html) {
  const data = /<tw-passagedata\b[^>]*\bname="companion-data"[^>]*>([\s\S]*?)<\/tw-passagedata>/.exec(html)?.[1]
  if (!data) return null
  try {
    const said = JSON.parse(data.replace(/&(?:quot|#39|lt|gt|amp);/g, (c) => UNESCAPED[c]))?.film?.sha256
    return typeof said === "string" && SHA256.test(said) ? said : null
  } catch {
    return null
  }
}

/**
 * A browser drops the fade between two pages when it is late, or when the tab is behind another. The next page is there
 * all the same, but a story format hears a promise refused and covers the page with "An unexpected error has occurred".
 * So a dropped fade is answered here, and every other error still reaches the book.
 */
const DROPPED_FADE = `<script>{const start=Document.prototype.startViewTransition;if(start)Document.prototype.startViewTransition=function(...a){const fade=start.apply(this,a);fade.ready.catch(()=>{});return fade}}</script>`

/**
 * The book's document with its policy as the first thing in it, before anything the book holds. What stands before the
 * policy would run without it, so the document is opened here and the book's own opening tags add nothing to it.
 * @param {string} html
 */
export function framedFilmBook(html) {
  return `<!doctype html><html><head><meta http-equiv="Content-Security-Policy" content="${FILM_BOOK_POLICY}"><meta name="referrer" content="no-referrer">${DROPPED_FADE}${html.replace(/^\uFEFF?\s*<!doctype[^>]*>/i, "")}`
}

/**
 * The page of a book loads no address in a frame, so a book cannot put another page in its own place. The book itself is
 * not loaded from an address, and is drawn. The rule is a header of that page. On the address that the companion's phone
 * page may show in a frame, both rules are said together, because the last header of a name is the only one sent.
 */
export function filmBookHeaders(env = process.env) {
  const source = "/chronicle/film/:episode/:film/book"
  const rule = "frame-src 'none'"
  const key = "Content-Security-Policy"
  return [
    { source, headers: [{ key, value: rule }] },
    ...phonePageFrameHeaders(env).map(({ has, headers }) => ({ source, has, headers: [{ key, value: `${headers[0].value}; ${rule}` }] })),
  ]
}
