"use server"

import { Redis } from "@upstash/redis"

// Initialize Redis client using environment variables
const redis = new Redis({
  url: process.env.KV_REST_API_URL!,
  token: process.env.KV_REST_API_TOKEN!,
})

export async function updateKeyContent(key: string, content: string) {
  try {
    console.log(`[Server Action] Updating key: ${key}`)
    console.log(`[Server Action] Content type: ${typeof content}`)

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

    // Store the value directly - we'll always receive content as a string from the editor
    await redis.set(key, content)
    console.log(`[Server Action] Key updated: ${key}`)

    // Verify the update
    const updatedValue = await redis.get(key)
    if (updatedValue === null) {
      throw new Error("Failed to verify update - value is null after update")
    }

    console.log(`[Server Action] Update verified. New value type: ${typeof updatedValue}`)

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
