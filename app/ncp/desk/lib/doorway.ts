// The doorway behind the story shows what a reader who is not signed in can
// open. For a chronicle address the question is put to the open door itself,
// as a visitor: the visitor's catalog (community episodes such as 57, with the
// Renaud packet it holds, are absent from it), the same resolver, and the room
// rule that keeps takes, ceremonies and desks out. Other kinds are judged by
// what their own door answers a visitor. The author is told why.
import { parseCitationAddress } from "@miadi/authors-desk"
import { parseMiadiChronicleUri } from "@miadi/inquiry-weave/references"
import { visibleTo } from "@/lib/chronicle-audience"
import { getManifest } from "@/app/chronicle/lib/getManifest"
import { enrichManifest } from "@/app/chronicle/lib/inference"
import { episodeDiagramExists } from "@/app/chronicle/lib/diagram"
import { episodeOwnFoundation } from "@/app/chronicle/lib/episodeFoundations"
import { openRouteFor } from "@/app/chronicle/lib/openRef"
import { roomFileFor } from "@/app/chronicle/lib/roomFile"

export interface DoorwayVerdict {
  ok: boolean
  reason?: string
}

export async function visitorCanOpen(address: string): Promise<DoorwayVerdict> {
  const parsed = parseCitationAddress(address)
  if (!parsed) return { ok: false, reason: "it is not an address the chronicle opens" }
  switch (parsed.kind) {
    case "review":
    case "foundation":
    case "prototype":
    case "notebook":
    case "rise":
    case "work": // a published work, at its registry (doi.org, Open Library)
      return { ok: true }
    case "tracing":
      return { ok: false, reason: "a trace or a prompt opens only for a signed-in reader" }
    case "ceremony":
    case "circle":
      return { ok: false, reason: "a ceremony or a circle asks its reader for a seat" }
    case "pde":
      return { ok: false, reason: "a decomposition is working material, not a page for a reader" }
    case "chronicle": {
      const uri = parseMiadiChronicleUri(address)
      if (!uri) return { ok: false, reason: "it names no episode" }
      let manifest
      try {
        manifest = await getManifest()
      } catch {
        return { ok: false, reason: "the chronicle could not be read" }
      }
      const packet = (episode: string, topic: string) => episodeOwnFoundation(episode, topic).hasReadme
      const asVisitor = openRouteFor(uri, enrichManifest(visibleTo(manifest, false)), episodeDiagramExists, packet, roomFileFor(false))
      if (asVisitor) return { ok: true }
      // Say why: the episode itself is hidden from visitors, or the path is.
      const signedIn = openRouteFor(uri, enrichManifest(manifest), episodeDiagramExists, packet, roomFileFor(false))
      return signedIn
        ? { ok: false, reason: `episode ${uri.segments[0]} is for the community: a visitor sees a 404 there` }
        : { ok: false, reason: "the path is outside the room a visitor sees (a take, a ceremony, a desk), or names nothing" }
    }
  }
}
