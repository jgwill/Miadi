/**
 * Pure helper for recording a child-retry failure to both the canonical Redis
 * store and the durable Neon shadow, returning honest durability flags.
 *
 * Design contract (additive, non-breaking):
 *   - `recorded`       → true only when the canonical Redis write succeeded.
 *   - `shadowRecorded` → true only when the Neon shadow write also succeeded.
 *
 * The caller is responsible for deciding what to do when `shadowRecorded` is
 * false (e.g., include it in the operator response for observability).
 *
 * `redisWrite` is allowed to throw; the caller's catch block MUST handle that
 * case and set `recorded: false` in the operator response.
 *
 * `neonWrite` is wrapped here — failures are caught and surfaced only via
 * the `shadowRecorded: false` flag, never as a thrown exception, so the Neon
 * shadow path cannot cause the caller to misclassify a Redis failure.
 *
 * Ref: jgwill/Miadi#239, jgwill/Miadi#241, jgwill/Miadi#245
 */

export type RetryFailureRecordingResult = {
  /** True when the canonical Redis write completed without error. */
  recorded: boolean
  /** True when the Neon durable shadow write also completed without error. */
  shadowRecorded: boolean
}

/**
 * Record a retry failure to Redis (canonical) and Neon (shadow).
 *
 * @param redisWrite - Performs the canonical Redis write. May throw; callers
 *   must catch and report `recorded: false` when it does.
 * @param neonWrite  - Performs the Neon shadow write. Failures are caught
 *   internally and surfaced only via `shadowRecorded: false`.
 */
export async function recordRetryFailureWithShadow(
  redisWrite: () => Promise<void>,
  neonWrite: () => Promise<void>,
): Promise<RetryFailureRecordingResult> {
  // Canonical write — let it throw so the caller's catch block fires.
  await redisWrite()

  // Shadow write — swallow errors, surface them via the flag instead.
  let shadowRecorded = true
  try {
    await neonWrite()
  } catch {
    shadowRecorded = false
  }

  return { recorded: true, shadowRecorded }
}
