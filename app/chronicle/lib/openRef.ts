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
 * link to. The bare diagram form is admitted by existence only, exactly as on
 * the article page (SPEC §7) — a tail that is neither an episode nor an
 * existing diagram opens nothing.
 */

import type { ChronicleEntryView } from "./types"
import type { ParsedChronicleUri } from "./dsl"
import { resolveChronicleRef } from "./resolveRef"
import { isInventoryRef, inventoryEpisodeSegments } from "./inventoryRef"
import {
  isExplicitDiagramRef,
  isDiagramCandidate,
  diagramEpisodeSegments,
  diagramName,
} from "./diagramRef"

/** The app route a reference opens, or null when it names no episode. */
export function openRouteFor(
  parsed: ParsedChronicleUri,
  entries: ChronicleEntryView[],
  diagramExists: (episodeName: string, diagram: string) => boolean,
): string | null {
  const episodeAt = (segments: string[]) =>
    resolveChronicleRef({ ...parsed, segments }, entries).target

  if (isInventoryRef(parsed)) {
    return episodeAt(inventoryEpisodeSegments(parsed)).route ?? null
  }
  if (isExplicitDiagramRef(parsed)) {
    return episodeAt(diagramEpisodeSegments(parsed)).route ?? null
  }

  const direct = episodeAt(parsed.segments)
  if (direct.resolved) return direct.route ?? null

  if (isDiagramCandidate(parsed)) {
    const episode = episodeAt(diagramEpisodeSegments(parsed))
    if (episode.resolved && episode.name && diagramExists(episode.name, diagramName(parsed))) {
      return episode.route ?? null
    }
  }
  return null
}
