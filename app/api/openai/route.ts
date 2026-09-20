import { Redis } from "@upstash/redis"
import { getModelConfig, getDefaultModelConfig } from "@/lib/openai-config"
import type { OpenAIRequest } from "@/types/openai-config"
import { validateApiToken } from "@/lib/api-access"

// Initialize Redis client
const redis = new Redis({
  url: process.env.KV_REST_API_URL!,
  token: process.env.KV_REST_API_TOKEN!,
})

// Reuse the validateToken function from memory API
async function validateToken(request: Request, requireWriter = false): Promise<boolean> {
  return validateApiToken(request, requireWriter)
}

// POST endpoint to make OpenAI API requests
export async function POST(request: Request) {
  try {
    // Provider calls consume server authority and require writer access. #657
    if (!(await validateToken(request, true))) {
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

    // Parse the request body
    const body: OpenAIRequest = await request.json()

    // Check if required parameters are provided
    if (!body.prompt) {
      return new Response(
        JSON.stringify({
          error: "Missing parameters",
          message: "Prompt is required",
        }),
        {
          status: 400,
          headers: { "Content-Type": "application/json" },
        },
      )
    }

    // Get the model configuration
    const modelConfig = body.modelId ? await getModelConfig(body.modelId) : await getDefaultModelConfig()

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

    // Prepare the OpenAI API request
    const openaiRequest = {
      model: modelConfig.id,
      prompt: body.prompt,
      max_tokens: body.maxTokens || modelConfig.maxTokens || 1024,
      temperature: body.temperature || modelConfig.temperature || 0.7,
      stream: body.stream || false,
    }

    // Set up the headers for the OpenAI API request
    const headers: HeadersInit = {
      "Content-Type": "application/json",
      Authorization: `Bearer ${modelConfig.apiKey}`,
    }

    if (modelConfig.organization) {
      headers["OpenAI-Organization"] = modelConfig.organization
    }

    // Make the request to OpenAI API
    const baseUrl = modelConfig.baseUrl || "https://api.openai.com"
    const openaiResponse = await fetch(`${baseUrl}/v1/completions`, {
      method: "POST",
      headers,
      body: JSON.stringify(openaiRequest),
    })

    // Handle streaming response
    if (body.stream && openaiResponse.body) {
      return new Response(openaiResponse.body, {
        headers: {
          "Content-Type": "text/event-stream",
          "Cache-Control": "no-cache",
          Connection: "keep-alive",
        },
      })
    }

    // Handle regular response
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

    // Return the OpenAI response
    return new Response(
      JSON.stringify({
        id: data.id,
        model: data.model,
        choices: data.choices.map((choice: any) => ({
          text: choice.text,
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
    console.error("Error processing OpenAI request:", error)

    return new Response(
      JSON.stringify({
        error: "Internal server error",
        message: "An error occurred while processing the OpenAI request",
      }),
      {
        status: 500,
        headers: { "Content-Type": "application/json" },
      },
    )
  }
}
