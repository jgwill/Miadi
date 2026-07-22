// Environment resolution for @miadi/hermes-conductor.

/** Default sessiondata root used when no env override is set. */
export const DEFAULT_SESSION_ROOT = "/src/_sessiondata";

/**
 * Resolve the sessiondata root directory.
 *
 * Precedence (most specific → shared → default):
 *   1. `MIADI_CONDUCTOR_SESSION_ROOT` (preferred, conductor-namespaced) if set and non-empty.
 *   2. `CONDUCTOR_SESSION_ROOT` (legacy conductor alias) if set and non-empty — kept for backward compatibility.
 *   3. `MIADI_SESSIONDATA_ROOT` (shared ecosystem override, honored by hooks-core and
 *      plan-insight) if set and non-empty — keeps the conductor writing to the same root
 *      as the hooks perspectives when an operator sets the documented global redirect.
 *   4. the default (`/src/_sessiondata`).
 */
export function resolveSessionRoot(
  env: Record<string, string | undefined> = process.env
): string {
  const namespaced = env["MIADI_CONDUCTOR_SESSION_ROOT"];
  if (namespaced !== undefined && namespaced !== "") return namespaced;
  const legacy = env["CONDUCTOR_SESSION_ROOT"];
  if (legacy !== undefined && legacy !== "") return legacy;
  const shared = env["MIADI_SESSIONDATA_ROOT"];
  if (shared !== undefined && shared !== "") return shared;
  return DEFAULT_SESSION_ROOT;
}
