import { Redis } from "@upstash/redis"
import { getAllModelConfigs, getModelConfig, saveModelConfig, deleteModelConfig } from "@/lib/openai-config"
import type { OpenAIModelConfig } from "@/types/openai-config"

// Initialize Redis client
const redis = new Redis({
  url: process.env.KV_REST_API_URL!,
  token: process.env.KV_REST_API_TOKEN!,
})

// Reuse the validateToken function from memory API
function validateToken(request: Request, requireWriter = false): boolean {
  // Get the Authorization header
  const authHeader = request.headers.get("Authorization")

  // Check if the header exists and starts with "Bearer "
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return false
  }

  // Extract the token
  const token = authHeader.substring(7) // Remove "Bearer " prefix

  if (requireWriter) {
    // For operations that require writer access, check against the writer token
    return token === process.env.ITERAX_TOKEN_WRITER || token === process.env.THREEWAY_TOKEN
  } else {
    // For read operations, check against either token (writers can also read)
    return token === process.env.ITERAX_TOKEN || token === process.env.ITERAX_TOKEN_WRITER || token === process.env.THREEWAY_TOKEN
  }
}

// GET endpoint to retrieve OpenAI model configurations
export async function GET(request: Request) {
  try {
    // Validate the token (either reader or writer)
    if (!validateToken(request)) {
      return new Response(
        JSON.stringify({
          error: "Unauthorized",
          message: "Invalid or missing authentication token",
        }),
        {
          status: 401,
          headers: {
            "Content-Type": "application/json",
            "WWW-Authenticate": "Bearer",
          },
        },
      )
    }

    // Get the URL object to extract query parameters
    const { searchParams } = new URL(request.url)

    // Check if a specific model ID is requested
    const modelId = searchParams.get("id")

    if (modelId) {
      // Fetch a specific model configuration
      const config = await getModelConfig(modelId)

      if (!config) {
        return new Response(
          JSON.stringify({
            error: "Model not found",
            message: `No configuration found for model ID: ${modelId}`,
          }),
          {
            status: 404,
            headers: { "Content-Type": "application/json" },
          },
        )
      }

      // Mask the API key for security
      const maskedConfig = {
        ...config,
        apiKey: `${config.apiKey.substring(0, 3)}...${config.apiKey.substring(config.apiKey.length - 4)}`,
      }

      return new Response(JSON.stringify(maskedConfig), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      })
    } else {
      // Fetch all model configurations
      const configs = await getAllModelConfigs()

      // Mask the API keys for security
      const maskedConfigs = configs.map((config) => ({
        ...config,
        apiKey: `${config.apiKey.substring(0, 3)}...${config.apiKey.substring(config.apiKey.length - 4)}`,
      }))

      return new Response(
        JSON.stringify({
          models: maskedConfigs,
          count: maskedConfigs.length,
          timestamp: new Date().toISOString(),
        }),
        {
          status: 200,
          headers: { "Content-Type": "application/json" },
        },
      )
    }
  } catch (error) {
    console.error("Error accessing OpenAI configurations:", error)

    return new Response(
      JSON.stringify({
        error: "Internal server error",
        message: "An error occurred while accessing OpenAI configurations",
      }),
      {
        status: 500,
        headers: { "Content-Type": "application/json" },
      },
    )
  }
}

// POST endpoint to create/update OpenAI model configurations
export async function POST(request: Request) {
  try {
    // Validate the token with writer permission required
    if (!validateToken(request, true)) {
      return new Response(
        JSON.stringify({
          error: "Unauthorized",
          message: "Invalid or missing writer authentication token",
        }),
        {
          status: 401,
          headers: {
            "Content-Type": "application/json",
            "WWW-Authenticate": "Bearer",
          },
        },
      )
    }

    // Parse the request body
    const config: OpenAIModelConfig = await request.json()

    // Validate required fields
    if (!config.id || !config.name || !config.apiKey) {
      return new Response(
        JSON.stringify({
          error: "Missing parameters",
          message: "Model ID, name, and API key are required",
        }),
        {
          status: 400,
          headers: { "Content-Type": "application/json" },
        },
      )
    }

    // Save the configuration
    await saveModelConfig(config)

    // Return success response with masked API key
    const maskedConfig = {
      ...config,
      apiKey: `${config.apiKey.substring(0, 3)}...${config.apiKey.substring(config.apiKey.length - 4)}`,
    }

    return new Response(
      JSON.stringify({
        model: maskedConfig,
        timestamp: new Date().toISOString(),
        message: "Model configuration saved successfully",
      }),
      {
        status: 200,
        headers: { "Content-Type": "application/json" },
      },
    )
  } catch (error) {
    console.error("Error saving OpenAI configuration:", error)

    return new Response(
      JSON.stringify({
        error: "Internal server error",
        message: "An error occurred while saving the OpenAI configuration",
      }),
      {
        status: 500,
        headers: { "Content-Type": "application/json" },
      },
    )
  }
}

// DELETE endpoint to remove OpenAI model configurations
export async function DELETE(request: Request) {
  try {
    // Validate the token with writer permission required
    if (!validateToken(request, true)) {
      return new Response(
        JSON.stringify({
          error: "Unauthorized",
          message: "Invalid or missing writer authentication token",
        }),
        {
          status: 401,
          headers: {
            "Content-Type": "application/json",
            "WWW-Authenticate": "Bearer",
          },
        },
      )
    }

    // Get the URL object to extract query parameters
    const { searchParams } = new URL(request.url)

    // Get the model ID from the query parameters
    const modelId = searchParams.get("id")

    // If no model ID is provided, return an error
    if (!modelId) {
      return new Response(
        JSON.stringify({
          error: "Missing model ID",
          message: "Please provide a model ID parameter in the URL",
        }),
        {
          status: 400,
          headers: { "Content-Type": "application/json" },
        },
      )
    }

    // Check if the model exists
    const config = await getModelConfig(modelId)
    if (!config) {
      return new Response(
        JSON.stringify({
          error: "Model not found",
          message: `No configuration found for model ID: ${modelId}`,
        }),
        {
          status: 404,
          headers: { "Content-Type": "application/json" },
        },
      )
    }

    // Delete the configuration
    await deleteModelConfig(modelId)

    // Return success response
    return new Response(
      JSON.stringify({
        id: modelId,
        timestamp: new Date().toISOString(),
        message: "Model configuration deleted successfully",
      }),
      {
        status: 200,
        headers: { "Content-Type": "application/json" },
      },
    )
  } catch (error) {
    console.error("Error deleting OpenAI configuration:", error)

    return new Response(
      JSON.stringify({
        error: "Internal server error",
        message: "An error occurred while deleting the OpenAI configuration",
      }),
      {
        status: 500,
        headers: { "Content-Type": "application/json" },
      },
    )
  }
}
