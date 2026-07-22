// Environment resolution for @miadi/hermes-conductor.

/** Default sessiondata root used when no env override is set. */
export const DEFAULT_SESSION_ROOT = "/src/_sessiondata";

/**
 * Resolve the sessiondata root directory.
 *
 * Precedence:
 *   1. `MIADI_CONDUCTOR_SESSION_ROOT` (preferred, namespaced) if set and non-empty.
 *   2. `CONDUCTOR_SESSION_ROOT` (legacy) if set and non-empty — kept for backward compatibility.
 *   3. the default (`/src/_sessiondata`).
 */
export function resolveSessionRoot(
  env: Record<string, string | undefined> = process.env
): string {
  const namespaced = env["MIADI_CONDUCTOR_SESSION_ROOT"];
  if (namespaced !== undefined && namespaced !== "") return namespaced;
  const legacy = env["CONDUCTOR_SESSION_ROOT"];
  if (legacy !== undefined && legacy !== "") return legacy;
  return DEFAULT_SESSION_ROOT;
}
