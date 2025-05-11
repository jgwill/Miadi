import { kv } from "@vercel/kv"

export interface SubkeyInfo {
  key: string
  displayKey: string
  isActive: boolean
}

/**
 * Scans for subkeys of a given key pattern
 */
export async function scanSubkeys(baseKey: string, currentKey: string): Promise<SubkeyInfo[]> {
  try {
    // Handle different key prefixes
    let prefix = ""
    if (baseKey.startsWith("redstones:")) {
      prefix = "redstones:"
    } else if (baseKey.startsWith("lattices:")) {
      prefix = "lattices:"
    } else if (baseKey.startsWith("lattice:")) {
      prefix = "lattice:"
    }

    // Get the pattern to scan for
    const pattern = `${prefix}${currentKey}*`

    // Scan for keys matching the pattern
    const keys = await kv.keys(pattern)

    // Map keys to SubkeyInfo objects
    return keys.map((key) => {
      const displayKey = key.replace(`${prefix}`, "")
      return {
        key,
        displayKey,
        isActive: false,
      }
    })
  } catch (error) {
    console.error("Error scanning subkeys:", error)
    return []
  }
}

/**
 * Gets the parent key of a given key
 */
export function getParentKey(key: string): string | null {
  // Handle different key prefixes
  let prefix = ""
  let keyWithoutPrefix = key

  if (key.startsWith("redstones:")) {
    prefix = "redstones:"
    keyWithoutPrefix = key.replace("redstones:", "")
  } else if (key.startsWith("lattices:")) {
    prefix = "lattices:"
    keyWithoutPrefix = key.replace("lattices:", "")
  } else if (key.startsWith("lattice:")) {
    prefix = "lattice:"
    keyWithoutPrefix = key.replace("lattice:", "")
  }

  // Find the last dot in the key
  const lastDotIndex = keyWithoutPrefix.lastIndexOf(".")

  // If there's no dot, there's no parent
  if (lastDotIndex === -1) {
    return null
  }

  // Get the parent key
  const parentKey = keyWithoutPrefix.substring(0, lastDotIndex)

  // Return the parent key with the prefix
  return `${prefix}${parentKey}`
}

/**
 * Scans for keys matching a pattern
 */
export async function scanKeys(pattern: string): Promise<string[]> {
  try {
    // Scan for keys matching the pattern
    const keys = await kv.keys(`*${pattern}*`)
    return keys
  } catch (error) {
    console.error("Error scanning keys:", error)
    return []
  }
}
