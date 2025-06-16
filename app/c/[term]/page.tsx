import { Redis } from "@upstash/redis"
import { AdvancedClusterView } from "@/components/advanced-cluster-view"
import type { Metadata } from "next"
import { GlyphSearchPanel } from "@/components/glyph-search-panel"

// Initialize Redis client
const redis = new Redis({
  url: process.env.KV_REST_API_URL!,
  token: process.env.KV_REST_API_TOKEN!,
})

// Generate metadata for the page
export async function generateMetadata({ params }: { params: Promise<{ term: string }> }): Promise<Metadata> {
  const { term } = await params
  const decodedTerm = decodeURIComponent(term)

  return {
    title: `Key Cluster: ${decodedTerm}`,
    description: `Visualize Redis keys containing "${decodedTerm}" in a cluster view`,
  }
}

export default async function ClusterPage({ params }: { params: Promise<{ term: string }> }) {
  const { term } = await params
  const decodedTerm = decodeURIComponent(term)

  try {
    // Create a pattern to search for keys containing the term
    const pattern = `*${decodedTerm}*`

    // Fetch keys from Redis
    const keys = await redis.keys(pattern)

    // Sort keys alphabetically
    keys.sort()

    return (
      <main className="flex min-h-screen flex-col items-center p-2 sm:p-4 pt-16">
        <div className="w-full max-w-6xl">
          <h1 className="text-2xl font-bold mb-4 dark:text-white">Key Cluster: "{decodedTerm}"</h1>

          {/* Collapsible Glyph Search Panel */}
          <div className="mb-4">
            <GlyphSearchPanel />
          </div>

          <AdvancedClusterView term={decodedTerm} keys={keys} />
        </div>
      </main>
    )
  } catch (error) {
    console.error("Error fetching keys:", error)
    return (
      <main className="flex min-h-screen flex-col items-center p-2 sm:p-4 pt-16">
        <div className="w-full max-w-6xl">
          <h1 className="text-2xl font-bold mb-4 dark:text-white">Key Cluster: "{decodedTerm}"</h1>
          <div className="bg-white dark:bg-gray-800 p-3 sm:p-4 md:p-6 rounded-lg shadow-md">
            <h2 className="text-xl font-bold text-red-500 dark:text-red-400 mb-4">Error Loading Keys</h2>
            <p className="dark:text-gray-300">
              There was an error fetching keys containing "{decodedTerm}". Please try again later.
            </p>
          </div>
        </div>
      </main>
    )
  }
}
