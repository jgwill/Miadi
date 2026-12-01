import { readFile } from "node:fs/promises"
import { relative } from "node:path"
import { attachEpisodeStory, listEpisodeStories } from "@miadi/inquiry-weave"
import { EpisodePathError, isOutsideTheRoom, resolveEpisodeFile } from "@miadi/episode-vessel"
import { toEpisodeStoryEntry, type EpisodeStoryEntry } from "@miadi/episodic-memory-schema"
import { readStory } from "@miadi/story-format"
import { episodeHiddenFromRequest } from "@/lib/chronicle-audience"
import { requireHolding } from "@/lib/chronicle-holdings"
import { doorContext, errorResponse, noStore, readJsonBody, refOf, type RefRouteContext } from "../../shared"
import { vesselOptions } from "../files/shared"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

async function fileStory(episode: string, entry: EpisodeStoryEntry) {
  if (entry.store !== "file" || !entry.path) return null
  const file = resolveEpisodeFile(episode, entry.path, vesselOptions())
  if (isOutsideTheRoom(relative(file.dir, file.path)) || !file.path.endsWith(".json")) return null
  return readStory(JSON.parse(await readFile(file.path, "utf8")))
}

export async function GET(request: Request, context: RefRouteContext) {
  try {
    const { identity, stories } = await listEpisodeStories(doorContext(), await refOf(context))
    if (await episodeHiddenFromRequest(request, identity.name)) return noStore({ error: "episode_not_found" }, 404)
    const query = new URL(request.url).searchParams
    if (!query.has("id")) return noStore({ episode: { path: identity.name, number: identity.number }, stories, count: stories.length })
    const entry = stories.find(s => s.store === "file" && s.id === query.get("id"))
    const story = entry && await fileStory(identity.name, entry)
    if (!story || !entry) return noStore({ error: "story_not_found" }, 404)
    if (!query.has("download")) return noStore(story)
    return new Response(JSON.stringify(story, null, 2) + "\n", { headers: {
      "Content-Type": "application/json", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff",
      "Content-Disposition": 'attachment; filename="' + entry.id + '.story.json"',
    } })
  } catch (error) {
    if (error instanceof EpisodePathError) return noStore({ error: "story_not_found" }, 404)
    return errorResponse(error)
  }
}

export async function POST(request: Request, context: RefRouteContext) {
  const denied = await requireHolding(request, "story")
  if (denied) return denied
  const read = await readJsonBody(request)
  if ("denied" in read) return read.denied
  const { body } = read
  const story = toEpisodeStoryEntry(body)
  if (!story) return noStore({ error: "invalid_story" }, 422)
  try {
    const ctx = doorContext()
    const ref = await refOf(context)
    if (story.store === "file") {
      const { identity } = await listEpisodeStories(ctx, ref)
      try {
        if (!await fileStory(identity.name, story)) return noStore({ error: "invalid_story_file" }, 422)
      } catch {
        return noStore({ error: "invalid_story_file", message: "Choose a readable Story Architect JSON file from this episode." }, 422)
      }
    }
    const result = await attachEpisodeStory(ctx, ref, { story, dryRun: body.dryRun === true, land: body.land !== false })
    return noStore(result, !result.ok ? 409 : result.dryRun || !result.created ? 200 : 201)
  } catch (error) {
    return errorResponse(error)
  }
}
