import { kv } from "@vercel/kv"

export interface SubkeyInfo {
  key: string
  displayKey: string
  isActive: boolean
}

const KNOWN_PREFIXES = ["redstones:", "lattices:", "lattice:"] as const

/** Extract the namespace prefix from a Redis key. */
function extractPrefix(key: string): { prefix: string; bare: string } {
  for (const p of KNOWN_PREFIXES) {
    if (key.startsWith(p)) {
      return { prefix: p, bare: key.slice(p.length) }
    }
  }
  return { prefix: "", bare: key }
}

/**
 * Scans for subkeys of a given key pattern.
 * Both params may include the prefix — it is stripped before building the pattern.
 */
export async function scanSubkeys(baseKey: string, currentKey: string): Promise<SubkeyInfo[]> {
  try {
    const { prefix } = extractPrefix(baseKey)
    const { bare } = extractPrefix(currentKey)

    // Scan for sibling keys sharing the same parent namespace
    const pattern = `${prefix}${bare}*`
    const keys = await kv.keys(pattern)

    return keys.map((key) => {
      const { bare: displayKey } = extractPrefix(key)
      return { key, displayKey, isActive: key === currentKey }
    })
  } catch (error) {
    console.error("Error scanning subkeys:", error)
    return []
  }
}

/**
 * Gets the parent key of a given key (dot-separated hierarchy).
 */
export function getParentKey(key: string): string | null {
  const { prefix, bare } = extractPrefix(key)
  const lastDotIndex = bare.lastIndexOf(".")
  if (lastDotIndex === -1) return null
  return `${prefix}${bare.substring(0, lastDotIndex)}`
}

/**
 * Scans for keys matching a pattern.
 */
export async function scanKeys(pattern: string): Promise<string[]> {
  try {
    return await kv.keys(`*${pattern}*`)
  } catch (error) {
    console.error("Error scanning keys:", error)
    return []
  }
}
