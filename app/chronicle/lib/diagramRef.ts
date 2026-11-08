/**
 * miadi-chronicle:// diagram-reference helpers (v1.1) — the state-machine shape.
 *
 * Contract: rispecs/miadi-chronicle-dsl/SPEC.md §7. Pure and dependency-free
 * (like dsl.ts and inventoryRef.ts) so tests compile this file alone.
 *
 * A diagram reference addresses a state machine living in an episode's
 * diagrams/ room. Three forms, deterministic:
 *   miadi-chronicle://311/diagrams/relational-factory   reserved penultimate segment
 *   miadi-chronicle://311/relational-factory?mc.show=diagram   rendering option
 *   miadi-chronicle://311/relational-factory             bare — resolved by fallback:
 * the bare form is admitted at RESOLUTION time only (server layer): when the
 * final segment does not resolve as an episode but the episode named by the
 * segments before it holds diagrams/<name>.smdf.json, the reference is a
 * diagram. Existence decides; nothing is guessed.
 */

import type { ParsedChronicleUri } from "./dsl"

/** Reserved penultimate segment marking the diagrams room. */
export const DIAGRAMS_SEGMENT = "diagrams"

/** True when the URI names the diagram shape explicitly (segment or option).
 *  The bare form is detected later, with the filesystem's testimony. */
export function isExplicitDiagramRef(parsed: ParsedChronicleUri): boolean {
  if (parsed.options.show === "diagram") return true
  return (
    parsed.segments.length >= 3 &&
    parsed.segments[parsed.segments.length - 2] === DIAGRAMS_SEGMENT
  )
}

/** Could this URI be a bare diagram reference? (≥2 segments, not explicit,
 *  not another artifact shape.) The caller must confirm with existence. */
export function isDiagramCandidate(parsed: ParsedChronicleUri): boolean {
  return parsed.segments.length >= 2 && !isExplicitDiagramRef(parsed)
}

/** The path segments that resolve to the EPISODE for a diagram reference. */
export function diagramEpisodeSegments(parsed: ParsedChronicleUri): string[] {
  const segs = parsed.segments
  if (segs.length >= 3 && segs[segs.length - 2] === DIAGRAMS_SEGMENT) {
    return segs.slice(0, -2)
  }
  return segs.slice(0, -1)
}

/** The diagram's name — final segment, `.smdf.json` optional. */
export function diagramName(parsed: ParsedChronicleUri): string {
  const last = parsed.segments[parsed.segments.length - 1]
  return last.replace(/\.smdf\.json$/, "").replace(/\.json$/, "")
}
