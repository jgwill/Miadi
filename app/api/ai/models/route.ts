import { getModels, getModelById } from "@/lib/models-config"

// Validate the token (require writer token)
function validateWriterToken(request: Request): boolean {
  // Get the Authorization header
  const authHeader = request.headers.get("Authorization")

  // Check if the header exists and starts with "Bearer "
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return false
  }

  // Extract the token
  const token = authHeader.substring(7) // Remove "Bearer " prefix

  // For AI operations, require writer permission
  return token === process.env.ITERAX_TOKEN_WRITER || token === process.env.THREEWAY_TOKEN
}

export async function GET(request: Request) {
  try {
    // Validate the writer token
    if (!validateWriterToken(request)) {
      return new Response(
        JSON.stringify({
          error: "Unauthorized",
          message: "Writer authentication required to access AI models",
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
      const model = getModelById(modelId)

      if (!model) {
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

      return new Response(JSON.stringify(model), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      })
    } else {
      // Fetch all model configurations
      const models = getModels()

      return new Response(
        JSON.stringify({
          models,
          count: models.length,
          timestamp: new Date().toISOString(),
        }),
        {
          status: 200,
          headers: { "Content-Type": "application/json" },
        },
      )
    }
  } catch (error) {
    console.error("Error accessing model configurations:", error)

    return new Response(
      JSON.stringify({
        error: "Internal server error",
        message: "An error occurred while accessing model configurations",
      }),
      {
        status: 500,
        headers: { "Content-Type": "application/json" },
      },
    )
  }
}
