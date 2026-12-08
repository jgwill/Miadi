/**
 * Open a drawing by its address, wherever it is kept (rispecs/weaverbird/SPEC.md,
 * rispecs/shared-drawing/SPEC.md phase 2): a repository's `rise://` address or an episode's
 * `miadi-chronicle://<episode>/diagrams/<file>`. The route and the page both open drawings here,
 * after the gate (./access.ts) admitted the caller.
 *
 * Server-only.
 */

import { episodeHiddenFromRequest } from "@/lib/chronicle-audience"
import { isEpisodeDrawingAddress, parseEpisodeDrawingAddress, readEpisodeDrawing, type EpisodeDrawing } from "./episode-drawing"
import { ADDRESS_HINT, parseDrawingAddress, readRepoDrawing, weaverbirdGithubToken, type RepoDrawing, type Refusal } from "./repo-drawing"

export type WeaverbirdDrawing = RepoDrawing | EpisodeDrawing

export async function openDrawing(address: string, request: Request): Promise<{ ok: true; drawing: WeaverbirdDrawing } | Refusal> {
  if (isEpisodeDrawingAddress(address)) {
    const parsed = parseEpisodeDrawingAddress(address)
    if (!parsed.ok) return parsed
    return readEpisodeDrawing(parsed.value, { hidden: (folder) => episodeHiddenFromRequest(request, folder) })
  }
  if (!/^rise:/i.test(address.trim())) return { ok: false, status: 400, error: "Not a drawing's address: a rise:// or miadi-chronicle:// address", hint: ADDRESS_HINT }
  const parsed = parseDrawingAddress(address)
  if (!parsed.ok) return parsed
  return readRepoDrawing(parsed.value, { token: weaverbirdGithubToken() })
}
