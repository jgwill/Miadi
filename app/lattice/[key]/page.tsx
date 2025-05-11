import { Redis } from "@upstash/redis"
import { ContentRenderer } from "@/components/content-renderer"
import { notFound } from "next/navigation"
import { extractTitle } from "@/lib/extract-title"
import type { Metadata } from "next"

// Import the scanSubkeys function and SubkeyNavigator component
import { scanSubkeys, getParentKey } from "@/lib/scan-subkeys"
import { SubkeyNavigator } from "@/components/subkey-navigator"

// Initialize Redis client
const redis = new Redis({
  url: process.env.KV_REST_API_URL!,
  token: process.env.KV_REST_API_TOKEN!,
})

// Helper function to ensure proper key formatting
function formatLatticeKey(key: string): string {
  // URL decode the key first (in case it's URL encoded)
  const decodedKey = decodeURIComponent(key)

  // Remove any existing "lattice:" prefix to avoid double prefixing
  const cleanKey = decodedKey.replace(/^lattice:/, "")

  // Add the "lattice:" prefix (singular form)
  return `lattice:${cleanKey}`
}

// Generate metadata for the page
export async function generateMetadata({ params }: { params: { key: string } }): Promise<Metadata> {
  const { key } = params
  const redisKey = formatLatticeKey(key)

  try {
    const content = await redis.get(redisKey)
    const title = content ? extractTitle(content, key) : key

    return {
      title: `Lattice: ${title}`,
    }
  } catch (error) {
    // If there's an error, just use the key as the title
    return {
      title: `Lattice: ${key}`,
    }
  }
}

// Update the LatticePage component to include subkey scanning
export default async function LatticePage({ params }: { params: { key: string } }) {
  const { key } = params

  try {
    // Format the key with the proper prefix
    const redisKey = formatLatticeKey(key)

    console.log("Fetching Redis key:", redisKey) // Debug log

    // Fetch content from Redis
    const content = await redis.get(redisKey)

    // If no content found, show 404
    if (content === null) {
      console.log("Key not found in Redis:", redisKey) // Debug log
      notFound()
    }

    // Scan for subkeys
    const subkeys = await scanSubkeys(redisKey, redisKey)

    // Get the parent key
    const parentKey = getParentKey(redisKey)

    return (
      <main className="flex min-h-screen flex-col items-center p-2 sm:p-4 pt-16">
        <div className="w-full max-w-6xl">
          {/* Add the SubkeyNavigator component */}
          <SubkeyNavigator subkeys={subkeys} currentKey={redisKey} parentKey={parentKey} keyType="lattice" />

          <div className="bg-white dark:bg-gray-800 p-3 sm:p-4 md:p-6 rounded-lg shadow-md">
            <ContentRenderer content={content} />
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
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-4">Debug info: Attempted to load key "{key}"</p>
          </div>
        </div>
      </main>
    )
  }
}
