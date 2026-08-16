/* Key parsing for the navigation bar's key lookups.
 *
 * Extracted from components/navbar.tsx when the two chrome bars were folded
 * into one (components/section-nav.tsx). Pure functions, no React, no router —
 * so the routing rules that used to be buried in a client component can be
 * asserted directly: tests/nav-keys.test.mjs.
 */

/** Strip the optional `redstones:` prefix and surrounding whitespace. */
export function cleanRedstoneKey(key: string): string {
  return key.trim().replace(/^redstones:/, "")
}

/**
 * Strip the lattice prefix and report which one it was.
 * `lattice:` is the singular form and routes to /lattice/<key>;
 * `lattices:` (or no prefix) routes to /lattices/<key>.
 */
export function processLatticeKey(key: string): { cleanKey: string; isSingular: boolean } {
  const trimmedKey = key.trim()

  if (trimmedKey.startsWith("lattice:")) {
    return { cleanKey: trimmedKey.replace(/^lattice:/, ""), isSingular: true }
  }

  return { cleanKey: trimmedKey.replace(/^lattices:/, ""), isSingular: false }
}

/** Route for a RedStone key, or null when the key is empty. */
export function redstoneHref(key: string): string | null {
  const cleanedKey = cleanRedstoneKey(key)
  if (!cleanedKey) return null
  return `/redstones/${encodeURIComponent(cleanedKey)}`
}

/** Route for a Lattice key, singular or plural, or null when the key is empty. */
export function latticeHref(key: string): string | null {
  const { cleanKey, isSingular } = processLatticeKey(key)
  if (!cleanKey) return null
  const encodedKey = encodeURIComponent(cleanKey)
  return isSingular ? `/lattice/${encodedKey}` : `/lattices/${encodedKey}`
}

/** Route for a cluster search term, or null when the term is empty. */
export function clusterHref(term: string): string | null {
  const trimmed = term.trim()
  if (!trimmed) return null
  return `/c/${encodeURIComponent(trimmed)}`
}
