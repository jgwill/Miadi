"use server"

import { Redis } from "@upstash/redis"

// Initialize Redis client using environment variables
const redis = new Redis({
  url: process.env.KV_REST_API_URL!,
  token: process.env.KV_REST_API_TOKEN!,
})

export async function updateKeyContent(key: string, value: any) {
  try {
    console.log(`[Server Action] Updating key: ${key}`, { valueType: typeof value })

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

    // Get the current value to compare
    const currentValue = await redis.get(key)
    console.log(`[Server Action] Current value type: ${typeof currentValue}`)

    // Ensure we're using the right format for the value
    // If the current value is a string and the new value is an object, stringify it
    let processedValue = value
    if (typeof currentValue === "string" && typeof value === "object") {
      processedValue = JSON.stringify(value)
      console.log(`[Server Action] Converting object to string for key: ${key}`)
    }

    // If the current value is an object and the new value is a string, try to parse it
    if (typeof currentValue === "object" && typeof value === "string") {
      try {
        processedValue = JSON.parse(value)
        console.log(`[Server Action] Converting string to object for key: ${key}`)
      } catch (e) {
        console.log(`[Server Action] Failed to parse string as JSON, keeping as string`)
        // Keep as string if parsing fails
      }
    }

    // Update the key in Redis
    console.log(`[Server Action] Setting value for key: ${key}`, { processedValueType: typeof processedValue })
    await redis.set(key, processedValue)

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
