import { Redis } from "@upstash/redis"
import { ContentRenderer } from "@/components/content-renderer"
import { LatticeGraph } from "@/components/lattice-graph"
import { notFound } from "next/navigation"
import { extractTitle } from "@/lib/extract-title"
import type { Metadata } from "next"
import { formatLatticeKey, singularFallbackKey, parseStoryLattice } from "@/lib/lattice"
import { scanSubkeys, getParentKey } from "@/lib/scan-subkeys"
import { SubkeyNavigator } from "@/components/subkey-navigator"

const redis = new Redis({
  url: process.env.KV_REST_API_URL!,
  token: process.env.KV_REST_API_TOKEN!,
})

/**
 * Fetch content from Redis, trying `lattices:` then `lattice:` prefix.
 * Returns [content, actualKey] or [null, null].
 */
async function fetchLatticeContent(key: string): Promise<[unknown, string] | [null, null]> {
  const primaryKey = formatLatticeKey(key)
  const content = await redis.get(primaryKey)
  if (content !== null) return [content, primaryKey]

  const fallbackKey = singularFallbackKey(key)
  const fallback = await redis.get(fallbackKey)
  if (fallback !== null) return [fallback, fallbackKey]

  return [null, null]
}

export async function generateMetadata({ params }: { params: Promise<{ key: string }> }): Promise<Metadata> {
  const { key } = await params
  try {
    const [content] = await fetchLatticeContent(key)
    const lattice = content ? parseStoryLattice(content) : null
    const title = lattice ? lattice.title : content ? extractTitle(content, key) : key
    return { title: `Lattice: ${title}` }
  } catch {
    return { title: `Lattice: ${key}` }
  }
}

export default async function LatticePage({ params }: { params: Promise<{ key: string }> }) {
  const { key } = await params

  try {
    const [content, actualKey] = await fetchLatticeContent(key)

    if (content === null || actualKey === null) {
      notFound()
    }

    // Try to parse as structured StoryLattice
    const lattice = parseStoryLattice(content)

    // Scan for subkeys
    const subkeys = await scanSubkeys(actualKey, actualKey)
    const parentKey = getParentKey(actualKey)

    return (
      <main className="flex min-h-screen flex-col items-center p-2 sm:p-4 pt-16">
        <div className="w-full max-w-6xl">
          <SubkeyNavigator subkeys={subkeys} currentKey={actualKey} parentKey={parentKey} keyType="lattice" />

          <div className="bg-white dark:bg-gray-800 p-3 sm:p-4 md:p-6 rounded-lg shadow-md">
            {lattice ? (
              <LatticeGraph lattice={lattice} />
            ) : (
              <ContentRenderer content={content} />
            )}
          </div>
        </div>
      </main>
    )
  } catch (error) {
    console.error("Error fetching Lattice content:", error)
    return (
      <main className="flex min-h-screen flex-col items-center p-2 sm:p-4 pt-16">
        <div className="w-full max-w-6xl">
          <div className="bg-white dark:bg-gray-800 p-3 sm:p-4 md:p-6 rounded-lg shadow-md">
            <h2 className="text-xl font-bold text-red-500 dark:text-red-400 mb-4">Error Loading Lattice</h2>
            <p className="dark:text-gray-300">
              There was an error loading the content for this Lattice key. Please try again later.
            </p>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-4">Debug info: Attempted to load key &quot;{key}&quot;</p>
          </div>
        </div>
      </main>
    )
  }
}
