/**
 * Honcho peer identity + observation mapping for Miadi personas.
 *
 * Personas (data/personas.json) and human users become Honcho peers.
 * A persona's `memoryScope.retention` drives whether Honcho builds a
 * durable self-representation of it (observeMe).
 */

export interface PersonaMemoryScope {
  patterns?: string[]
  retention?: "permanent" | "session-based" | string
  ceremonialPhases?: string[]
}

export interface SessionPeerObservation {
  observeMe?: boolean
  observeOthers?: boolean
}

/** Normalize any raw identifier into a Honcho-safe peer id. */
export function toPeerId(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9-]+/g, "")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
}

export function personaToPeerId(personaId: string): string {
  return toPeerId(personaId)
}

export function userToPeerId(userId?: string): string {
  const fallback = process.env.HONCHO_DEFAULT_USER_PEER || "guillaume"
  const source = userId && userId.trim() !== "" ? userId : fallback
  return toPeerId(source)
}

/**
 * Derive session observation settings for a persona peer.
 *
 * - `retention: "permanent"` → Honcho models the persona itself (observeMe)
 * - `session-based` or absent → the persona observes others only
 */
export function personaObservation(memoryScope?: PersonaMemoryScope): SessionPeerObservation {
  return {
    observeMe: memoryScope?.retention === "permanent",
    observeOthers: true,
  }
}

/** Human users are always modeled and always observe others. */
export const USER_OBSERVATION: SessionPeerObservation = {
  observeMe: true,
  observeOthers: true,
}
