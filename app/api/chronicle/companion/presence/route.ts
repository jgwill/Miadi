import path from "node:path"
import { resolveEpisodeDir } from "@miadi/episode-vessel"
import { episodeHiddenFromRequest } from "@/lib/chronicle-audience"
import { requireApiAccess } from "@/lib/api-access"
import { chronicleRoot } from "@/app/chronicle/lib/getManifest"
import { companionStateDir, readCompanionPresence } from "@/app/chronicle/lib/companionPresence"

/**
 * GET /api/chronicle/companion/presence?episode=<folder or number> → `{ state }`
 *
 * Whether a Mia seat listens in the episode: `listening`, `answering`, `answered` or `away`,
 * from the heartbeat its listener writes (app/chronicle/lib/companionPresence.ts). The
 * episode room asks every twenty seconds and on focus, so its diagrams say whether a mark
 * will be heard. Read as the room reads the episode; only the state leaves the host.
 */

export const dynamic = "force-dynamic"

const NO_STORE = { "cache-control": "no-store" }

export async function GET(request: Request) {
  const episode = new URL(request.url).searchParams.get("episode") ?? ""
  let folder: string
  try {
    folder = path.basename(resolveEpisodeDir(episode, { root: chronicleRoot() }).dir)
  } catch {
    return Response.json({ error: `no episode ${episode}` }, { status: 404, headers: NO_STORE })
  }
  if (await episodeHiddenFromRequest(request, folder)) {
    const denied = await requireApiAccess(request)
    if (denied) return denied
  }
  return Response.json({ state: readCompanionPresence(companionStateDir(), folder) }, { headers: NO_STORE })
}
