/**
 * The book door for an episode (jgwill/Miadi#592).
 *
 * Serves ONE published story out of the Twine shelf, reached through the
 * episode that owns it. Modelled on the audio route next door
 * (`../../audio/[file]/route.ts`): the caller names an episode and a story id —
 * NEVER a path — and every filename comes from the manifest, not the request.
 *
 * The containment chain, in order:
 *   1. the story id is rejected outright if it carries a separator or `..`;
 *   2. the episode is looked up in the chronicle manifest by folder name, so an
 *      unknown episode segment resolves to nothing (it is never joined to a path);
 *   3. the story must appear in THAT episode's `stories[]`, as attached by
 *      `linkStoryForms` — an id belonging to another episode does not open here;
 *   4. the entry must be `kind: "html"` — a directory entry is a companion, not a page;
 *   5. the manifest-supplied basename is re-checked (bare name, html extension)
 *      and resolved inside the shelf root;
 *   6. the file must be a regular file of sane size whose realpath still sits
 *      inside the shelf's realpath.
 * Anything else is 404 — the same answer for "does not exist" and "not yours".
 *
 * Served as a real `text/html` response, not an iframe `srcDoc` and not inlined
 * into a page, so the story runs exactly as it does when opened locally.
 */

import fs from "node:fs/promises"
import { getManifest } from "../../../lib/getManifest"
import { findStoryBySlug, statStoryFile } from "../../../lib/storyShelf"
import { episodeHiddenFromRequest } from "@/lib/chronicle-audience"

export const dynamic = "force-dynamic"

export async function GET(
  req: Request,
  ctx: { params: Promise<{ episode: string; story: string }> },
) {
  const { episode: rawEpisode, story: rawStory } = await ctx.params
  const episode = decodeURIComponent(rawEpisode)
  if (await episodeHiddenFromRequest(req, episode)) return new Response("Not found", { status: 404 }) // #712
  const story = decodeURIComponent(rawStory)

  // (1) An id is an id. Nothing that looks like a path is entertained.
  if (story.includes("/") || story.includes("\\") || story.includes("..")) {
    return new Response("Not found", { status: 404 })
  }

  // (2) The episode segment is resolved against the catalog, never the filesystem.
  const manifest = await getManifest()
  const entry = manifest.episodes.find((e) => e.name === episode)
  if (!entry) return new Response("Not found", { status: 404 })

  // (3) + (4) The story must belong to this episode, and must be a page.
  const match = findStoryBySlug(entry.stories, story)
  if (!match || match.kind !== "html") return new Response("Not found", { status: 404 })

  // (5) + (6) Containment against the shelf root, on the name the manifest gave us.
  const resolved = await statStoryFile(match.name)
  if (!resolved) return new Response("Not found", { status: 404 })

  const body = await fs.readFile(resolved.path)
  return new Response(body, {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Content-Length": String(resolved.size),
      // A book is a person's work, not a CDN asset: revalidate, never share-cache.
      "Cache-Control": "private, max-age=0, must-revalidate",
      "Content-Disposition": "inline",
      "Referrer-Policy": "no-referrer",
      "X-Frame-Options": "SAMEORIGIN",
    },
  })
}
