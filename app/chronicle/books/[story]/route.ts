/**
 * The shelf door (jgwill/Miadi#592).
 *
 * The episode-scoped door (`/chronicle/[episode]/book/[story]`) is the way in
 * for a book whose filename carries an episode number. Four entries on the shelf
 * carry none — both spellings of *The Room Lent It Ears*, `dummy1.html`, and
 * `Portal-Branch-Map` — and `linkStoryForms` skips them by design, so no episode
 * can ever lend them a door. This route is theirs: the same containment, scoped
 * to the shelf catalog instead of one episode's `stories[]`.
 *
 * Identical discipline to its sibling: the caller supplies a story id, never a
 * path; the filename comes only from the manifest; `kind: "html"` only; the
 * resolved realpath must stay inside the shelf root. 404 on anything else.
 */

import fs from "node:fs/promises"
import { findStoryBySlug, getStoryLibrary, statStoryFile } from "../../lib/storyShelf"
import { hiddenEpisodeNumbers, requestIsSignedIn } from "@/lib/chronicle-audience"

export const dynamic = "force-dynamic"

export async function GET(req: Request, ctx: { params: Promise<{ story: string }> }) {
  const { story: rawStory } = await ctx.params
  const story = decodeURIComponent(rawStory)

  if (story.includes("/") || story.includes("\\") || story.includes("..")) {
    return new Response("Not found", { status: 404 })
  }

  const library = await getStoryLibrary()
  const match = findStoryBySlug(library?.stories, story)
  if (!match || match.kind !== "html") return new Response("Not found", { status: 404 })
  // A community episode's book is not on a visitor's shelf (jgwill/Miadi#712).
  if (match.episodeNumber !== undefined && hiddenEpisodeNumbers(await requestIsSignedIn(req)).has(match.episodeNumber)) {
    return new Response("Not found", { status: 404 })
  }

  const resolved = await statStoryFile(match.name)
  if (!resolved) return new Response("Not found", { status: 404 })

  const body = await fs.readFile(resolved.path)
  return new Response(body, {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Content-Length": String(resolved.size),
      "Cache-Control": "private, max-age=0, must-revalidate",
      "Content-Disposition": "inline",
      "Referrer-Policy": "no-referrer",
      "X-Frame-Options": "SAMEORIGIN",
    },
  })
}
