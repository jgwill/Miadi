/**
 * Per-event timeout configuration for GitHub webhook hooks.
 *
 * Motivation: some hooks (e.g. `milestone`) run long-lived foreground processes
 * such as `miaco decompose run --engine claude`, which routinely exceed the
 * default 30 s window and cause spurious `hook.execute.failed` traces.
 *
 * Design contract:
 *   - DEFAULT_HOOK_TIMEOUT_MS is the baseline for all events not listed here.
 *   - EVENT_TIMEOUTS keys override the default for specific event types.
 *   - getTimeoutForEvent() is a pure function with no side-effects; it is safe
 *     to import in tests without mocking external dependencies.
 *
 * Ref: milestone.created replay / hook.execute.failed at ~30088 ms
 */

export const DEFAULT_HOOK_TIMEOUT_MS = 30_000;

/** Per-event timeout overrides (milliseconds). */
export const EVENT_TIMEOUTS: Record<string, number> = {
  milestone: 120_000,
};

/**
 * Return the appropriate exec timeout for the given GitHub event type.
 * Falls back to DEFAULT_HOOK_TIMEOUT_MS for any unlisted event.
 */
export function getTimeoutForEvent(eventType: string): number {
  return EVENT_TIMEOUTS[eventType] ?? DEFAULT_HOOK_TIMEOUT_MS;
}
