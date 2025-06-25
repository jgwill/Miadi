import { getModelById, getDefaultModel } from "@/lib/models-config"

// Define the request interface
interface AIRequest {
  modelId?: string
  prompt: string
  maxTokens?: number
  temperature?: number
}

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
  return token === process.env.ITERAX_TOKEN_WRITER
}

export async function POST(request: Request) {
  try {
    // Validate the writer token
    if (!validateWriterToken(request)) {
      return new Response(
        JSON.stringify({
          error: "Unauthorized",
          message: "Writer authentication required to access AI API",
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
    const body: AIRequest = await request.json()

    // Check if prompt is provided
    if (!body.prompt) {
      return new Response(
        JSON.stringify({
          error: "Missing prompt",
          message: "The prompt parameter is required",
        }),
        {
          status: 400,
          headers: { "Content-Type": "application/json" },
        },
      )
    }

    // Get the model configuration
    const modelConfig = body.modelId ? getModelById(body.modelId) : getDefaultModel()

    if (!modelConfig) {
      return new Response(
        JSON.stringify({
          error: "Model not found",
          message: body.modelId
            ? `No configuration found for model ID: ${body.modelId}`
            : "No default model configuration found",
        }),
        {
          status: 404,
          headers: { "Content-Type": "application/json" },
        },
      )
    }

    // Prepare the OpenAI API request for chat completions (fine-tuned models)
    const openaiRequest = {
      model: modelConfig.id,
      messages: [
        {
          role: "user",
          content: body.prompt
        }
      ],
      max_tokens: body.maxTokens || 1024,
      temperature: body.temperature || 0.7,
    }

    // Set up the headers for the OpenAI API request
    const headers: HeadersInit = {
      "Content-Type": "application/json",
      Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
    }

    // Make the request to OpenAI API (using chat completions for fine-tuned models)
    const openaiResponse = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers,
      body: JSON.stringify(openaiRequest),
    })

    // Handle the response
    const data = await openaiResponse.json()

    // Check for errors from OpenAI
    if (!openaiResponse.ok) {
      return new Response(
        JSON.stringify({
          error: data.error?.type || "OpenAI API Error",
          message: data.error?.message || "Unknown error occurred",
          code: data.error?.code,
        }),
        {
          status: openaiResponse.status,
          headers: { "Content-Type": "application/json" },
        },
      )
    }

    // Return the OpenAI response (formatted for chat completions)
    return new Response(
      JSON.stringify({
        id: data.id,
        model: data.model,
        choices: data.choices.map((choice: any) => ({
          text: choice.message?.content || choice.text,
          index: choice.index,
          finish_reason: choice.finish_reason,
        })),
        usage: data.usage,
      }),
      {
        status: 200,
        headers: { "Content-Type": "application/json" },
      },
    )
  } catch (error) {
    console.error("Error processing AI request:", error)

    return new Response(
      JSON.stringify({
        error: "Internal server error",
        message: "An error occurred while processing the AI request",
      }),
      {
        status: 500,
        headers: { "Content-Type": "application/json" },
      },
    )
  }
}
