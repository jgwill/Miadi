import { Redis } from "@upstash/redis"
import { MarkdownContent } from "@/app/components/markdown-content"
import AutoRefreshIndicator from "@/components/auto-refresh-indicator"
import { extractTitle } from "@/lib/extract-title"
import type { Metadata } from "next"

// Force dynamic rendering
export const dynamic = 'force-dynamic'

// Initialize Redis client using environment variables
const redis = new Redis({
  url: process.env.KV_REST_API_URL!,
  token: process.env.KV_REST_API_TOKEN!,
})

// Generate metadata for the page
export async function generateMetadata(): Promise<Metadata> {
  try {
    // Check if the forge is open
    const forgeOpenValue = await redis.get("Forge:Open")
    const isForgeOpen = forgeOpenValue === 1 || forgeOpenValue === "1"

    // Determine which content key to use
    const contentKey = isForgeOpen ? "Current:Thread" : "Forge:Closed.Content"

    // Fetch the appropriate content
    const content = (await redis.get(contentKey)) as string | null

    if (content) {
      const title = extractTitle(content, contentKey)
      return {
        title: `EdgeHub: ${title}`,
      }
    }
  } catch (err) {
    console.error(`Error generating metadata: ${err}`)
  }

  // Default title if we couldn't extract one
  return {
    title: "EdgeHub.Click",
  }
}

/**
 * The Forge thread: the Markdown that `Forge:Open` selects in Redis, as the
 * home page showed it before the wall took `/` (2026-10-06). The four
 * placeholder discussion categories were retired with that move.
 */
export default async function Forge() {
  // Check the Forge:Open key to determine which content to display
  let isForgeOpen = false
  let contentKey = "Current:Thread"
  let content: string | null = null
  let error: string | null = null

  try {
    // Check if the forge is open
    const forgeOpenValue = await redis.get("Forge:Open")
    isForgeOpen = forgeOpenValue === 1 || forgeOpenValue === "1"

    // Determine which content key to use
    contentKey = isForgeOpen ? "Current:Thread" : "Forge:Closed.Content"

    // Fetch the appropriate content
    content = (await redis.get(contentKey)) as string | null

    console.log(`Forge status: ${isForgeOpen ? "Open" : "Closed"}, using key: ${contentKey}`)
  } catch (err) {
    console.error(`Error fetching from Redis: ${err}`)
    error = `Failed to load content (${contentKey})`
  }

  // Update the return statement to support dark mode
  return (
    <main className="flex min-h-screen flex-col items-center justify-start p-2 sm:p-4 md:p-6">
      <div className="w-full max-w-5xl bg-white dark:bg-gray-800 p-3 sm:p-4 md:p-6 rounded-lg shadow-md">
        
        {error ? (
          <div className="text-red-500 dark:text-red-400 text-center">{error}</div>
        ) : content ? (
          <MarkdownContent content={content} />
        ) : (
          <div className="text-gray-500 dark:text-gray-400 text-center italic">
            No content available for {contentKey}
          </div>
        )}
      </div>

      {/* Auto-refresh indicator */}
      <AutoRefreshIndicator />
    </main>
  )
}
