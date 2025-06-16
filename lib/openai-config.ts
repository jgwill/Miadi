import { Redis } from "@upstash/redis"
import type { OpenAIModelConfig } from "@/types/openai-config"

// Initialize Redis client
const redis = new Redis({
  url: process.env.KV_REST_API_URL!,
  token: process.env.KV_REST_API_TOKEN!,
})

const SCAN_LIMIT = parseInt(process.env.SCAN_LIMIT || "1000", 10)

async function scanKeys(pattern: string, limit = SCAN_LIMIT): Promise<string[]> {
  const keys: string[] = []
  let cursor: number | string = 0
  do {
    const res = await redis.scan(cursor, { match: pattern, count: limit })
    cursor = res[0]
    const batch = res.slice(1) as string[]
    for (const key of batch) {
      keys.push(key)
      if (keys.length >= limit) {
        return keys
      }
    }
  } while (cursor !== 0 && cursor !== "0")
  return keys
}

// Redis key prefix for OpenAI configurations
const OPENAI_CONFIG_PREFIX = "openai:config:"

// Get all OpenAI model configurations
export async function getAllModelConfigs(): Promise<OpenAIModelConfig[]> {
  try {
    // Get all keys with the OpenAI config prefix using incremental scan
    const keys = await scanKeys(`${OPENAI_CONFIG_PREFIX}*`)

    if (!keys || keys.length === 0) {
      return []
    }

    // Fetch all configurations
    const configs: OpenAIModelConfig[] = []
    for (const key of keys) {
      const config = await redis.get(key)
      if (config) {
        configs.push(config as OpenAIModelConfig)
      }
    }

    return configs
  } catch (error) {
    console.error("Error fetching OpenAI configurations:", error)
    throw error
  }
}

// Get a specific model configuration by ID
export async function getModelConfig(id: string): Promise<OpenAIModelConfig | null> {
  try {
    const config = await redis.get(`${OPENAI_CONFIG_PREFIX}${id}`)
    return config as OpenAIModelConfig | null
  } catch (error) {
    console.error(`Error fetching OpenAI configuration for model ${id}:`, error)
    throw error
  }
}

// Get the default model configuration
export async function getDefaultModelConfig(): Promise<OpenAIModelConfig | null> {
  try {
    const configs = await getAllModelConfigs()
    return configs.find((config) => config.isDefault) || (configs.length > 0 ? configs[0] : null)
  } catch (error) {
    console.error("Error fetching default OpenAI configuration:", error)
    throw error
  }
}

// Save a model configuration
export async function saveModelConfig(config: OpenAIModelConfig): Promise<void> {
  try {
    // If this config is set as default, unset any existing default
    if (config.isDefault) {
      const configs = await getAllModelConfigs()
      for (const existingConfig of configs) {
        if (existingConfig.id !== config.id && existingConfig.isDefault) {
          existingConfig.isDefault = false
          await redis.set(`${OPENAI_CONFIG_PREFIX}${existingConfig.id}`, existingConfig)
        }
      }
    }

    // Save the configuration
    await redis.set(`${OPENAI_CONFIG_PREFIX}${config.id}`, config)
  } catch (error) {
    console.error(`Error saving OpenAI configuration for model ${config.id}:`, error)
    throw error
  }
}

// Delete a model configuration
export async function deleteModelConfig(id: string): Promise<void> {
  try {
    await redis.del(`${OPENAI_CONFIG_PREFIX}${id}`)
  } catch (error) {
    console.error(`Error deleting OpenAI configuration for model ${id}:`, error)
    throw error
  }
}
