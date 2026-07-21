/**
 * Lattice Listing Helpers
 *
 * Pure helpers for the Lattice collection endpoint (`/api/lattices`):
 * scan-pattern normalization, display-key stripping, and list-mode payload
 * construction. Kept dependency-free so they can be unit tested in isolation.
 */

export const LATTICE_LIST_DEFAULT_PATTERN = "lattices:*"

/**
 * Ensure a scan pattern is prefixed with "lattices:" (do not double-prefix;
 * accept patterns already starting with "lattices:" or "lattice:").
 */
export function normalizeLatticeListPattern(pattern?: string): string {
  if (!pattern) return LATTICE_LIST_DEFAULT_PATTERN
  if (pattern.startsWith("lattices:") || pattern.startsWith("lattice:")) return pattern
  return `lattices:${pattern}`
}

/**
 * Strip a leading "lattices:" or "lattice:" prefix for clean display.
 */
export function stripLatticeListPrefix(key: string): string {
  if (key.startsWith("lattices:")) return key.slice("lattices:".length)
  if (key.startsWith("lattice:")) return key.slice("lattice:".length)
  return key
}

export interface LatticeKeyListResult {
  pattern: string
  keys: string[]
  count: number
  total: number
  limit: number
}

/**
 * Build the list-mode response payload (pure, given the raw redis keys).
 */
export function buildLatticeKeyList(
  rawKeys: string[],
  pattern: string,
  limit: number,
  scanLimit: number,
): LatticeKeyListResult {
  const total = rawKeys.length
  const scanned = rawKeys.slice(0, scanLimit)
  const limited = scanned.slice(0, limit)
  const keys = limited.map(stripLatticeListPrefix)
  return { pattern, keys, count: keys.length, total, limit }
}
