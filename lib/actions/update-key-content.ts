"use server"

import { Redis } from "@upstash/redis"
import { currentMayWrite } from "@/lib/session"

// Initialize Redis client using environment variables
const redis = new Redis({
  url: process.env.KV_REST_API_URL!,
  token: process.env.KV_REST_API_TOKEN!,
})

export async function updateKeyContent(key: string, content: string) {
  // A server action is a public POST endpoint: without this check anyone who
  // could load a page carrying it could overwrite any key in this Redis.
  if (!(await currentMayWrite())) {
    return {
      success: false,
      error: "Not authorized",
      message: "Editing a key needs an admin signed in on this site (or the writer token at /me).",
    }
  }
  try {
    console.log(`[Server Action] Updating key: ${key}`)
    console.log(`[Server Action] Content type: ${typeof content}`)
    console.log(`[Server Action] Content length: ${content.length}`)

    // Validate the input
    if (!key) {
      throw new Error("Key is required")
    }

    if (content === undefined) {
      throw new Error("Content is required")
    }

    // Check if the key exists
    const exists = await redis.exists(key)
    if (!exists) {
      throw new Error(`No key found with name: ${key}`)
    }

    // Get the current value to determine its type
    const currentValue = await redis.get(key)
    console.log(`[Server Action] Current value type: ${typeof currentValue}`)

    // Try to parse the content as JSON if the current value is an object
    let processedContent = content
    if (typeof currentValue === "object" && currentValue !== null) {
      try {
        // If the content looks like JSON, parse it
        if (content.trim().startsWith("{") || content.trim().startsWith("[")) {
          processedContent = JSON.parse(content)
          console.log(`[Server Action] Parsed content as JSON object`)
        }
      } catch (e) {
        console.log(`[Server Action] Failed to parse as JSON, keeping as string: ${e}`)
      }
    }

    // Update the key in Redis
    console.log(`[Server Action] Setting value for key: ${key}`, { processedContentType: typeof processedContent })
    await redis.set(key, processedContent)

    // Verify the update
    const updatedValue = await redis.get(key)
    console.log(`[Server Action] Verification - Updated value type: ${typeof updatedValue}`)

    if (updatedValue === null) {
      throw new Error("Failed to verify update - value is null after update")
    }

    // Return success response
    return {
      success: true,
      key,
      message: "Key content updated successfully",
      timestamp: new Date().toISOString(),
    }
  } catch (error) {
    console.error("[Server Action] Error updating key content:", error)
    return {
      success: false,
      error: "Failed to update key content",
      message: error instanceof Error ? error.message : "An error occurred while updating key content",
    }
  }
}
