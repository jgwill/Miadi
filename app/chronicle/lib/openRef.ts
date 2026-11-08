/**
 * Where a miadi-chronicle reference opens in the browser.
 *
 * Contract: rispecs/miadi-chronicle-dsl/SPEC.md §4.1. Used by
 * GET /api/chronicle/open, the door a click from outside the browser goes
 * through: the terminal handler and the desktop scheme handler build
 * `<base>/api/chronicle/open?uri=…` and resolve nothing themselves, so a
 * client machine needs no catalog.
 *
 * An artifact reference opens its episode's room, the page its chip and card
 * link to, and so does an episode list (`<N>/ceremonies`, `<N>/circles`). A
 * ceremony or circle reference opens its own page, which asks the reader to
 * sign in or take their seat as the chip does (SPEC §9). The bare diagram form is admitted by existence only, exactly as on
 * the article page (SPEC §7) — a tail that is neither an episode nor an
 * existing diagram opens nothing.
 */

import type { ChronicleEntryView } from "./types"
import type { ParsedChronicleUri, ParsedWheelRef } from "./dsl"
import { resolveChronicleRef } from "./resolveRef"
import { isInventoryRef, inventoryEpisodeSegments } from "./inventoryRef"
import {
  isExplicitDiagramRef,
  isDiagramCandidate,
  diagramEpisodeSegments,
  diagramName,
} from "./diagramRef"
import { wheelListKind, wheelListEpisodeSegments } from "./wheelListRef"
import { wheelRoute } from "./wheelRefView"

/**
 * The page a ceremony or circle reference opens: the id as written, with no
 * wheel lookup, so the door says nothing about which ids exist. The page
 * itself decides what this reader sees.
 */
export function openRouteForWheelRef(parsed: ParsedWheelRef): string {
  return wheelRoute(parsed.kind, parsed.id)
}

/** The app route a reference opens, or null when it names no episode. */
export function openRouteFor(
  parsed: ParsedChronicleUri,
  entries: ChronicleEntryView[],
  diagramExists: (episodeName: string, diagram: string) => boolean,
  /** Whether an episode's own packet has a README to open; without it the room opens on itself (#713, V9). */
  packetReadmeExists: (episodeName: string, topic: string) => boolean = () => true,
  /** The file inside an episode a path opens on, or null when it names nothing this reader may open. */
  fileFor?: (episodeName: string, relativePath: string) => string | null,
): string | null {
  // No segments names no episode. Resolving [] would match an undefined
  // segment against the catalog, and a slugless entry would answer it.
  const routeAt = (segments: string[]): string | null => {
    if (segments.length === 0) return null
    const target = resolveChronicleRef({ ...parsed, segments }, entries).target
    return target.resolved && target.route ? target.route : null
  }

  // An episode's foundations (SPEC §10): the room, opened on the packet's
  // README when a topic is named. Checked first, as the page checks it, so a
  // topic spelling a reserved word still names a packet (jgwill/Miadi#713).
  if (parsed.artifact === "foundations" && !isExplicitDiagramRef(parsed)) {
    const room = routeAt(parsed.episodeSegments)
    if (!room || !parsed.artifactName) return room
    const episodeName = resolveChronicleRef({ ...parsed, segments: parsed.episodeSegments }, entries).target.name
    if (!episodeName || !packetReadmeExists(episodeName, parsed.artifactName)) return room
    const hash = room.indexOf("#")
    const head = hash === -1 ? room : room.slice(0, hash)
    const file = `file=${encodeURIComponent(`foundations/${parsed.artifactName}/README.md`)}`
    return `${head}${head.includes("?") ? "&" : "?"}${file}${hash === -1 ? "" : room.slice(hash)}`
  }
  // What an episode holds of what repositories provide (SPEC §13): the room, on its Capabilities card.
  if (parsed.artifact === "capabilities") {
    const room = routeAt(parsed.episodeSegments)
    return room ? `${room.split("#")[0]}#capabilities` : null
  }
  if (isInventoryRef(parsed)) return routeAt(inventoryEpisodeSegments(parsed))
  if (wheelListKind(parsed)) return routeAt(wheelListEpisodeSegments(parsed))
  // An explicit diagram whose episode does not resolve falls back to the whole
  // path, as the article page falls back to a chip over it.
  if (isExplicitDiagramRef(parsed)) {
    return routeAt(diagramEpisodeSegments(parsed)) ?? routeAt(parsed.segments)
  }

  const direct = routeAt(parsed.segments)
  if (direct) return direct

  if (isDiagramCandidate(parsed)) {
    const segments = diagramEpisodeSegments(parsed)
    const episode = resolveChronicleRef({ ...parsed, segments }, entries).target
    if (episode.resolved && episode.name && diagramExists(episode.name, diagramName(parsed))) {
      return episode.route ?? null
    }
  }

  // A path inside an episode (`120/threads.yaml#PT8`, `57/captures/<take>`,
  // `557/compaction/<checkpoint>/<layer>`): the room, opened on the file the
  // path names. `fileFor` decides which file a folder opens on and what this
  // reader may see; without it, nothing past the episode opens (jgwill/Miadi#713).
  if (fileFor) {
    for (let split = parsed.segments.length - 1; split >= 1; split--) {
      const episodeSegments = parsed.segments.slice(0, split)
      const target = resolveChronicleRef({ ...parsed, segments: episodeSegments }, entries).target
      if (!target.resolved || !target.route || !target.name) continue
      const file = fileFor(target.name, parsed.segments.slice(split).join("/"))
      if (!file) return null
      const hash = target.route.indexOf("#")
      const head = hash === -1 ? target.route : target.route.slice(0, hash)
      // An episode's plot threads open in the thread viewer: one thread by its
      // code (`threads.yaml#PT4`), or all of them (jgwill/Miadi#780).
      if (file === "threads.yaml" && !head.includes("?")) {
        return parsed.fragment ? `${head}/threads/${encodeURIComponent(parsed.fragment)}` : `${head}/threads`
      }
      const fragment = parsed.fragment ? `#${parsed.fragment}` : ""
      return `${head}${head.includes("?") ? "&" : "?"}file=${encodeURIComponent(file)}${fragment}`
    }
  }
  return null
}

// RFC 3986 characters a fragment may carry as they are, `%` included so an
// escape the author already wrote survives.
const FRAGMENT_SAFE = /[A-Za-z0-9\-._~!$&'()*+,;=:@/?%]/

/**
 * `route` as a Location header value. A route's episode name is already
 * encoded, but its fragment is the reference's own text, and a header value
 * holding a character above U+00FF (syllabics, an emoji) or a control byte
 * makes the Response constructor throw. Everything else in the fragment is
 * percent-encoded as UTF-8; a lone surrogate, which has no encoding, is dropped.
 */
export function locationFor(route: string): string {
  const hash = route.indexOf("#")
  if (hash === -1) return route
  let fragment = ""
  for (const char of route.slice(hash + 1)) {
    if (FRAGMENT_SAFE.test(char)) {
      fragment += char
      continue
    }
    try {
      fragment += encodeURIComponent(char)
    } catch {}
  }
  return `${route.slice(0, hash)}#${fragment}`
}
