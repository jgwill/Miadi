import { type NextRequest, NextResponse } from "next/server"

// Re-using the validateWriterToken function from lib/auth-utils.ts
// This ensures consistent authentication logic across your API.
import { validateWriterToken } from "@/lib/auth-utils"

// Set the runtime to 'edge' for optimal performance, especially for an API gateway
export const runtime = "edge"

export async function POST(req: NextRequest) {
  try {
    // 1. Authenticate the request using the writer token
    if (!validateWriterToken(req)) {
      return NextResponse.json(
        {
          status: "error",
          operation: "authentication",
          error: {
            code: "UNAUTHORIZED",
            message: "Writer authentication required to access the Model Context Protocol API",
          },
        },
        {
          status: 401,
          headers: {
            "WWW-Authenticate": "Bearer",
          },
        },
      )
    }

    // 2. Parse the incoming MCP request
    const { operation, payload } = await req.json()

    if (!operation) {
      return NextResponse.json(
        {
          status: "error",
          operation: "unknown",
          error: {
            code: "INVALID_REQUEST",
            message: "The 'operation' field is required in the MCP request body.",
          },
        },
        { status: 400 },
      )
    }

    // Construct the base URL for internal API calls
    const baseUrl = req.nextUrl.origin

    // Prepare headers for internal API calls (forwarding auth token)
    const internalApiHeaders: HeadersInit = {
      "Content-Type": "application/json",
      Authorization: req.headers.get("Authorization") || "", // Forward the writer token
    }

    let internalApiResponse: Response
    let internalApiData: any

    // 3. Dispatch based on the requested operation
    switch (operation) {
      case "get_memory":
        if (!payload || !payload.key) {
          return NextResponse.json(
            {
              status: "error",
              operation,
              error: {
                code: "INVALID_PAYLOAD",
                message: "Payload for 'get_memory' must contain a 'key'.",
              },
            },
            { status: 400 },
          )
        }
        internalApiResponse = await fetch(`${baseUrl}/api/memory?key=${encodeURIComponent(payload.key)}`, {
          method: "GET",
          headers: internalApiHeaders,
        })
        internalApiData = await internalApiResponse.json()

        if (!internalApiResponse.ok) {
          return NextResponse.json(
            {
              status: "error",
              operation,
              error: {
                code: internalApiData.error || "MEMORY_ERROR",
                message: internalApiData.message || "Failed to retrieve memory.",
              },
            },
            { status: internalApiResponse.status },
          )
        }
        return NextResponse.json({ status: "success", operation, data: internalApiData }, { status: 200 })

      case "set_memory":
        if (!payload || !payload.key || typeof payload.value === "undefined") {
          return NextResponse.json(
            {
              status: "error",
              operation,
              error: {
                code: "INVALID_PAYLOAD",
                message: "Payload for 'set_memory' must contain 'key' and 'value'.",
              },
            },
            { status: 400 },
          )
        }
        internalApiResponse = await fetch(`${baseUrl}/api/memory`, {
          method: "POST",
          headers: internalApiHeaders,
          body: JSON.stringify({ key: payload.key, value: payload.value }),
        })
        internalApiData = await internalApiResponse.json()

        if (!internalApiResponse.ok) {
          return NextResponse.json(
            {
              status: "error",
              operation,
              error: {
                code: internalApiData.error || "MEMORY_ERROR",
                message: internalApiData.message || "Failed to set memory.",
              },
            },
            { status: internalApiResponse.status },
          )
        }
        return NextResponse.json({ status: "success", operation, data: internalApiData }, { status: 200 })

      case "list_memory_keys":
        const pattern = payload?.pattern ? `&pattern=${encodeURIComponent(payload.pattern)}` : ""
        internalApiResponse = await fetch(`${baseUrl}/api/memory?list=true${pattern}`, {
          method: "GET",
          headers: internalApiHeaders,
        })
        internalApiData = await internalApiResponse.json()

        if (!internalApiResponse.ok) {
          return NextResponse.json(
            {
              status: "error",
              operation,
              error: {
                code: internalApiData.error || "MEMORY_ERROR",
                message: internalApiData.message || "Failed to list memory keys.",
              },
            },
            { status: internalApiResponse.status },
          )
        }
        return NextResponse.json({ status: "success", operation, data: internalApiData }, { status: 200 })

      case "generate_text":
        if (!payload || !payload.prompt) {
          return NextResponse.json(
            {
              status: "error",
              operation,
              error: {
                code: "INVALID_PAYLOAD",
                message: "Payload for 'generate_text' must contain a 'prompt'.",
              },
            },
            { status: 400 },
          )
        }
        internalApiResponse = await fetch(`${baseUrl}/api/ai`, {
          method: "POST",
          headers: internalApiHeaders,
          body: JSON.stringify({
            modelId: payload.modelId,
            prompt: payload.prompt,
            maxTokens: payload.maxTokens,
            temperature: payload.temperature,
          }),
        })
        internalApiData = await internalApiResponse.json()

        if (!internalApiResponse.ok) {
          return NextResponse.json(
            {
              status: "error",
              operation,
              error: {
                code: internalApiData.error || "AI_ERROR",
                message: internalApiData.message || "Failed to generate text.",
              },
            },
            { status: internalApiResponse.status },
          )
        }
        // Extract relevant data for the MCP response
        const generatedText = internalApiData.choices?.[0]?.text || ""
        const modelUsed = internalApiData.model || "unknown"
        const usage = internalApiData.usage || {}

        return NextResponse.json(
          {
            status: "success",
            operation,
            data: { text: generatedText, model: modelUsed, usage },
          },
          { status: 200 },
        )

      default:
        return NextResponse.json(
          {
            status: "error",
            operation,
            error: {
              code: "UNKNOWN_OPERATION",
              message: `Unknown operation: '${operation}'. Supported operations are: get_memory, set_memory, list_memory_keys, generate_text.`,
            },
          },
          { status: 400 },
        )
    }
  } catch (error) {
    console.error("Error in MCP API:", error)
    return NextResponse.json(
      {
        status: "error",
        operation: "internal_server_error",
        error: {
          code: "INTERNAL_SERVER_ERROR",
          message: (error as Error).message || "An unexpected error occurred in the MCP API.",
        },
      },
      { status: 500 },
    )
  }
}

// Optional: Add a GET method for basic health checks or instructions
export async function GET() {
  return NextResponse.json(
    {
      message: "Model Context Protocol (MCP) API is running.",
      description: "Send a POST request with 'operation' and 'payload' to interact with memory and AI.",
      supported_operations: ["get_memory", "set_memory", "list_memory_keys", "generate_text"],
      authentication: "Bearer ITERAX_TOKEN_WRITER required in Authorization header for POST requests.",
      example_get_memory: {
        url: "/api/mcp",
        method: "POST",
        body: {
          operation: "get_memory",
          payload: { key: "my-agent-state" },
        },
      },
      example_generate_text: {
        url: "/api/mcp",
        method: "POST",
        body: {
          operation: "generate_text",
          payload: { prompt: "Explain quantum entanglement simply.", modelId: "gpt-3.5-turbo-instruct" },
        },
      },
    },
    { status: 200 },
  )
}
