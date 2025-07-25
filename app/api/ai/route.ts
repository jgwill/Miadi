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

    // Handle different AI providers
    let apiResponse: Response
    let data: any

    if (modelConfig.provider === "Google") {
      // Vertex AI Gemini request
      const geminiRequest = {
        contents: [{
          role: "user",
          parts: [{
            text: body.prompt
          }]
        }],
        generationConfig: {
          temperature: body.temperature || 1,
          maxOutputTokens: body.maxTokens || 65535,
          topP: 0.95,
          thinkingConfig: {
            thinkingBudget: 0
          }
        },
        safetySettings: [
          {
            category: "HARM_CATEGORY_HATE_SPEECH",
            threshold: "OFF"
          },
          {
            category: "HARM_CATEGORY_DANGEROUS_CONTENT",
            threshold: "OFF"
          },
          {
            category: "HARM_CATEGORY_SEXUALLY_EXPLICIT",
            threshold: "OFF"
          },
          {
            category: "HARM_CATEGORY_HARASSMENT",
            threshold: "OFF"
          }
        ]
      }

      // Use Vertex AI endpoint with OAuth token
      const PROJECT_ID = process.env.GOOGLE_PROJECT_ID || "top-moment-465521-v9"
      const LOCATION_ID = "global"
      const API_ENDPOINT = "aiplatform.googleapis.com"
      
      // Check for OAuth token from gcloud
      const oauthToken = process.env.GOOGLE_OAUTH_TOKEN
      if (!oauthToken) {
        return new Response(
          JSON.stringify({
            error: "Configuration Error",
            message: "GOOGLE_OAUTH_TOKEN environment variable is required for Vertex AI. Run 'gcloud auth print-access-token' to get token.",
          }),
          {
            status: 500,
            headers: { "Content-Type": "application/json" },
          },
        )
      }

      const geminiHeaders: HeadersInit = {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${oauthToken}`,
      }

      apiResponse = await fetch(
        `https://${API_ENDPOINT}/v1/projects/${PROJECT_ID}/locations/${LOCATION_ID}/publishers/google/models/${modelConfig.id}:streamGenerateContent`,
        {
          method: "POST",
          headers: geminiHeaders,
          body: JSON.stringify(geminiRequest),
        }
      )

      data = await apiResponse.json()

      // Check for Gemini API errors
      if (!apiResponse.ok) {
        return new Response(
          JSON.stringify({
            error: data.error?.status || "Gemini API Error",
            message: data.error?.message || "Unknown error occurred",
            code: data.error?.code,
          }),
          {
            status: apiResponse.status,
            headers: { "Content-Type": "application/json" },
          },
        )
      }

      // Handle streaming response from Vertex AI
      const text = await apiResponse.text()
      
      // Parse streaming response - each line is a separate JSON object
      const lines = text.trim().split('\n').filter(line => line.trim())
      let fullText = ''
      let tokenCount = 0
      
      for (const line of lines) {
        try {
          const chunk = JSON.parse(line)
          if (chunk.candidates?.[0]?.content?.parts?.[0]?.text) {
            fullText += chunk.candidates[0].content.parts[0].text
          }
          if (chunk.usageMetadata?.totalTokenCount) {
            tokenCount = chunk.usageMetadata.totalTokenCount
          }
        } catch (parseError) {
          console.warn('Failed to parse streaming chunk:', line)
        }
      }
      
      // Format Gemini response to match OpenAI format
      return new Response(
        JSON.stringify({
          id: `gemini-${Date.now()}`,
          model: modelConfig.id,
          choices: [{
            text: fullText || "No response generated",
            index: 0,
            finish_reason: "stop",
          }],
          usage: {
            prompt_tokens: Math.floor(tokenCount * 0.7) || 0,
            completion_tokens: Math.floor(tokenCount * 0.3) || 0,
            total_tokens: tokenCount || 0,
          },
        }),
        {
          status: 200,
          headers: { "Content-Type": "application/json" },
        },
      )
    } else {
      // OpenAI API request (existing code)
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

      const headers: HeadersInit = {
        "Content-Type": "application/json",
        Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
      }

      apiResponse = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers,
        body: JSON.stringify(openaiRequest),
      })

      data = await apiResponse.json()

      // Check for errors from OpenAI
      if (!apiResponse.ok) {
        return new Response(
          JSON.stringify({
            error: data.error?.type || "OpenAI API Error",
            message: data.error?.message || "Unknown error occurred",
            code: data.error?.code,
          }),
          {
            status: apiResponse.status,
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
    }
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
