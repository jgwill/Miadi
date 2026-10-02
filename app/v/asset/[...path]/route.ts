/**
 * GET /v/asset/<absolute path> — serves one file from inside a configured view
 * root, with its real content type, so a published page works instead of merely
 * displaying.
 *
 * WHY THIS ROUTE EXISTS. /v rendered HTML into an iframe with `srcDoc`. A
 * document handed to `srcDoc` has no URL, so every relative reference in it has
 * nothing to resolve against: `style.css`, `scene.mjs`, `audio/narration.mp3`,
 * `timeline.json` all fail silently. The page still appears — as unstyled text
 * with buttons that do nothing, which reads like a broken page rather than a
 * missing base URL. Serving the document from a real URL and pointing the iframe
 * at it with `src` gives every relative reference the directory it was authored
 * against, and the page loads as its author built it.
 *
 * WHAT IT WIDENS, STATED PLAINLY. Before this, a view root exposed its .md and
 * .html files. Now it exposes every file beneath it whose extension is in
 * app/v/asset-types.ts — stylesheets, scripts, JSON, media, fonts. Three things
 * bound that:
 *   1. containment — `isPathContained`, the same realpath check the viewer uses,
 *      symlinks followed on both sides;
 *   2. the extension allowlist — anything absent is 415, never guessed at;
 *   3. dot-segment refusal — no path segment may begin with ".", which keeps
 *      .env, .git, .ssh and .claude unreadable even inside a permitted root.
 * config/view-roots.json says a root must contain nothing secret. That sentence
 * now covers more file types, and the config says so.
 *
 * Range requests are honoured for audio, video and PDF, because a narration
 * track that cannot be seeked is a player with a dead scrubber.
 *
 * WHO. A reader of the viewer, or a request under `/v/asset/_k/<key>/`, the
 * prefix the viewer frames a page at so its own requests carry a key
 * (app/v/viewer-access.ts, jgwill/Miadi#712).
 */

import fsSync from "node:fs"
import fs from "node:fs/promises"
import path from "node:path"
import { Readable } from "node:stream"
import { isPathContained, resolveDirectoryIndex } from "../../file-loader"
import { ASSET_CONTENT_TYPES, isSeekable } from "../../asset-types"
import { rewriteFileLinksInHtml } from "../../rewrite-file-links"
import { KEY_SEGMENT, verifyViewAssetKey, viewerAccessDenied } from "../../viewer-access"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

const BASE_HEADERS: Record<string, string> = {
  "Cache-Control": "private, max-age=0, must-revalidate",
  "Content-Disposition": "inline",
  "Referrer-Policy": "no-referrer",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "SAMEORIGIN",
  // Also applies on direct navigation: artifact scripts get an opaque origin,
  // never the signed-in application's cookies, storage or parent DOM. #657
  "Content-Security-Policy": "sandbox allow-scripts allow-downloads; base-uri 'none'; object-src 'none'",
}

function refuse(message: string, status: number) {
  return new Response(`${message}\n`, {
    status,
    headers: { "Content-Type": "text/plain; charset=utf-8", "X-Content-Type-Options": "nosniff" },
  })
}

/** `bytes=start-end`, `bytes=start-`, `bytes=-suffix`. Null when unusable. */
function parseRange(header: string | null, size: number): { start: number; end: number } | null {
  if (!header) return null
  const match = /^bytes=(\d*)-(\d*)$/.exec(header.trim())
  if (!match) return null
  const [, rawStart, rawEnd] = match

  if (rawStart === "" && rawEnd === "") return null
  if (rawStart === "") {
    const suffix = Number(rawEnd)
    if (!Number.isFinite(suffix) || suffix <= 0) return null
    return { start: Math.max(0, size - suffix), end: size - 1 }
  }
  const start = Number(rawStart)
  const end = rawEnd === "" ? size - 1 : Math.min(Number(rawEnd), size - 1)
  if (!Number.isFinite(start) || start > end || start >= size) return null
  return { start, end }
}

function streamOf(filePath: string, start?: number, end?: number): ReadableStream {
  const node = fsSync.createReadStream(filePath, start === undefined ? {} : { start, end })
  return Readable.toWeb(node) as unknown as ReadableStream
}

export async function GET(request: Request, ctx: { params: Promise<{ path: string[] }> }) {
  let { path: segments } = await ctx.params

  // A framed page's own requests carry the viewer's key in the path; anything
  // else needs a reader of the viewer, unless a public episode room already
  // shows the file (app/v/viewer-access.ts, jgwill/Miadi#712).
  const keyed = segments[0] === KEY_SEGMENT && segments.length > 2
  const key = keyed ? segments[1]! : null
  if (keyed) segments = segments.slice(2)

  // Next has already decoded these. Refuse "." and ".." and every dotfile in one
  // rule, before any filesystem call.
  if (segments.some((segment) => segment.startsWith(".") || segment.includes("\0"))) {
    return refuse("Dot-prefixed path segments are not served.", 403)
  }

  const requested = path.resolve(`/${segments.join("/")}`)

  if (key !== null && !verifyViewAssetKey(key, requested)) {
    return refuse("This viewer key has expired or does not cover this file; reopen the page in /v.", 403)
  }
  if (!keyed) {
    const denied = await viewerAccessDenied(request, requested)
    if (denied) return denied
  }

  if (!(await isPathContained(requested))) {
    return refuse("The requested path is outside the directories this viewer may read.", 403)
  }

  const filePath = (await resolveDirectoryIndex(requested)) ?? requested
  const extension = path.extname(filePath).toLowerCase()
  const contentType = ASSET_CONTENT_TYPES[extension]

  if (!contentType) {
    return refuse(`Files of type "${extension || "(none)"}" are not served by the viewer.`, 415)
  }

  let stats: fsSync.Stats
  try {
    stats = await fs.stat(filePath)
  } catch (error) {
    const code = error && typeof error === "object" && "code" in error ? error.code : null
    return refuse(code === "ENOENT" ? "The requested file does not exist." : "The requested file could not be read.", code === "ENOENT" ? 404 : 500)
  }
  if (!stats.isFile()) return refuse("The requested path is not a file.", 400)

  // HTML is read whole rather than streamed, so file:// links inside it keep
  // pointing back at the viewer — the one rewrite that survives the move from
  // srcDoc to src.
  if (extension === ".html" || extension === ".htm") {
    const html = rewriteFileLinksInHtml(await fs.readFile(filePath, "utf8"))
    return new Response(html, { status: 200, headers: { ...BASE_HEADERS, "Content-Type": contentType } })
  }

  const headers: Record<string, string> = { ...BASE_HEADERS, "Content-Type": contentType }
  if (isSeekable(contentType)) headers["Accept-Ranges"] = "bytes"

  const range = isSeekable(contentType) ? parseRange(request.headers.get("range"), stats.size) : null
  if (range) {
    return new Response(streamOf(filePath, range.start, range.end), {
      status: 206,
      headers: {
        ...headers,
        "Content-Range": `bytes ${range.start}-${range.end}/${stats.size}`,
        "Content-Length": String(range.end - range.start + 1),
      },
    })
  }

  return new Response(streamOf(filePath), {
    status: 200,
    headers: { ...headers, "Content-Length": String(stats.size) },
  })
}
