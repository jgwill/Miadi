"use server"

import { Redis } from "@upstash/redis"

// Initialize Redis client using environment variables
const redis = new Redis({
  url: process.env.KV_REST_API_URL!,
  token: process.env.KV_REST_API_TOKEN!,
})

export async function updateKeyContent(key: string, value: any) {
  try {
    // Validate the input
    if (!key) {
      throw new Error("Key is required")
    }

    if (value === undefined) {
      throw new Error("Value is required")
    }

    // Check if the key exists
    const exists = await redis.exists(key)
    if (!exists) {
      throw new Error(`No key found with name: ${key}`)
    }

    // Update the key in Redis
    await redis.set(key, value)

    // Return success response
    return {
      success: true,
      key,
      message: "Key content updated successfully",
      timestamp: new Date().toISOString(),
    }
  } catch (error) {
    console.error("Error updating key content:", error)
    return {
      success: false,
      error: "Failed to update key content",
      message: error instanceof Error ? error.message : "An error occurred while updating key content",
    }
  }
}
