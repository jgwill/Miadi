/**
 * miadi-chronicle:// artifact-reference helpers (v1.1) — the inventory shape.
 *
 * Contract: rispecs/miadi-chronicle-dsl/SPEC.md §7. Pure and dependency-free
 * (like dsl.ts) so tests can compile this file alone and the rules can travel
 * to other surfaces unchanged.
 *
 * An inventory reference addresses an ARTIFACT inside an episode rather than
 * the episode itself:
 *   miadi-chronicle://311/services-inventory
 *   miadi-chronicle://311?mc.show=inventory
 * Two triggers, deterministic and independent: the reserved artifact segment
 * as the LAST path segment, or the mc.show=inventory option. When the artifact
 * segment is present it is stripped before episode resolution; when only the
 * option is present the whole path resolves as usual and the artifact name
 * takes its default.
 */

import type { ParsedChronicleUri } from "./dsl"

/** Reserved artifact segments (v1.1 registry — one entry today). An episode
 *  folder can never collide: folder names are date-prefixed. */
export const INVENTORY_ARTIFACT_SEGMENT = "services-inventory"

/** True when this parsed URI asks for the inventory shape. */
export function isInventoryRef(parsed: ParsedChronicleUri): boolean {
  if (parsed.options.show === "inventory") return true
  return parsed.segments[parsed.segments.length - 1] === INVENTORY_ARTIFACT_SEGMENT
}

/**
 * The path segments that resolve to an EPISODE for an inventory reference:
 * the reserved artifact segment is stripped from the tail when present (and
 * when it is not the only segment — `miadi-chronicle://services-inventory`
 * stays an ordinary, almost certainly unresolved, episode reference).
 */
export function inventoryEpisodeSegments(parsed: ParsedChronicleUri): string[] {
  const last = parsed.segments[parsed.segments.length - 1]
  if (last === INVENTORY_ARTIFACT_SEGMENT && parsed.segments.length > 1) {
    return parsed.segments.slice(0, -1)
  }
  return parsed.segments
}

/** The artifact file stem this reference names (fixed in v1.1). */
export function inventoryArtifactName(_parsed: ParsedChronicleUri): string {
  return INVENTORY_ARTIFACT_SEGMENT
}
