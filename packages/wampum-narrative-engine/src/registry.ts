import type { RelationalPerspective } from './types.js'

/**
 * The positions the engine seeds. They are a starting set, not the set: a story
 * with no standing to fill `ELDER` registers its own positions instead, and a
 * registry that refused that would be a closed vocabulary wearing an open one's
 * name.
 */
export const SEED_PERSPECTIVES: readonly RelationalPerspective[] = Object.freeze([
  Object.freeze({
    id: 'ELDER',
    display: 'Elder',
    stance: 'Reads the belt as carried teaching — what it obliges, and to whom.',
    register: 'sacred',
    consent_required: true,
  }),
  Object.freeze({
    id: 'HOST',
    display: 'Host',
    stance: 'Reads as the party who convened the agreement and keeps its ground.',
    register: 'relational',
    consent_required: false,
  }),
  Object.freeze({
    id: 'GUEST',
    display: 'Guest',
    stance: 'Reads as the party who arrived into an agreement already standing.',
    register: 'relational',
    consent_required: false,
  }),
  Object.freeze({
    id: 'OBSERVER',
    display: 'Observer',
    stance: 'Reads as a witness with no stake in the bond and no authority over it.',
    register: 'relational',
    consent_required: false,
  }),
]) as readonly RelationalPerspective[]

export interface PerspectiveRegistry {
  list(): RelationalPerspective[]
  get(id: string): RelationalPerspective | undefined
  /** Add or replace a position. Any id is accepted; the set is open by design. */
  register(perspective: RelationalPerspective): void
  has(id: string): boolean
}

/**
 * An open registry. `seed` defaults to the four seeded positions; pass `[]` for
 * a story that registers only its own.
 */
export function createRegistry(seed: readonly RelationalPerspective[] = SEED_PERSPECTIVES): PerspectiveRegistry {
  const byId = new Map<string, RelationalPerspective>()
  for (const perspective of seed) byId.set(perspective.id, { ...perspective })
  return {
    list: () => [...byId.values()],
    get: (id) => byId.get(id),
    has: (id) => byId.has(id),
    register: (perspective) => {
      byId.set(perspective.id, { ...perspective })
    },
  }
}

/**
 * Whether a position may be generated into. The sacred register is refused to
 * any generator: a machine reading rendered in an Elder's register would be
 * mistaken for testimony, which is the one failure this boundary exists to stop.
 * A caller that gets `false` records a refusal — it does not filter output after.
 */
export function mayGenerateInto(perspective: RelationalPerspective): boolean {
  return perspective.register !== 'sacred' && !perspective.consent_required
}
