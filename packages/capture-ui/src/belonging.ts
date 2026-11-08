/**
 * The belonging algebra, as the vocabulary law rules it
 * (`rispecs/capture/capture-vocabulary.spec.md` §5):
 *
 * A take carries **0, 1, or 2 belongings** — `episode_path` and/or
 * `composition` (a musical-composition slug). Belonging is at most declared,
 * never demanded. A take with neither is an **inbox** take: a complete
 * resident awaiting the human's later choice — whole, lacking nothing.
 *
 * Never "xor": both belongings at once is legal, tested, real.
 */

/** 0, 1, or 2 belongings. Both absent = the inbox state. */
export interface TakeBelonging {
  /** Chronicle episode this take belongs to, when declared. */
  episode_path?: string
  /** Musical-composition slug this take belongs to, when declared. */
  composition?: string
}

/** True when neither belonging is declared — the inbox state (§5). */
export function isInbox(belonging: TakeBelonging | undefined): boolean {
  return !belonging?.episode_path && !belonging?.composition
}

/**
 * Field-wise merge honoring the timing ruling (§7): context MAY freeze at
 * start; belonging is declared at stop or deferred to the inbox. A field
 * declared at stop wins; a field frozen at start holds when stop is silent
 * about it; neither anywhere leaves the take in the inbox.
 */
export function mergeBelonging(
  frozenAtStart: TakeBelonging | undefined,
  declaredAtStop: TakeBelonging | undefined,
): TakeBelonging {
  const merged: TakeBelonging = {}
  const episodePath =
    declaredAtStop?.episode_path ?? frozenAtStart?.episode_path
  const composition = declaredAtStop?.composition ?? frozenAtStart?.composition
  if (episodePath) merged.episode_path = episodePath
  if (composition) merged.composition = composition
  return merged
}
