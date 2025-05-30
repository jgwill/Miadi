import { type NextRequest, NextResponse } from "next/server"

// Reuse the validateToken function from your existing API files
// This ensures consistency in authentication.
function validateWriterToken(request: NextRequest): boolean {
  const authHeader = request.headers.get("Authorization")
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return false
  }
  const token = authHeader.substring(7)
  return token === process.env.ITERAX_TOKEN_WRITER
}

// Set the runtime to 'edge' for optimal performance
export const runtime = "edge"

export async function POST(req: NextRequest) {
  try {
    // 1. Validate the writer token for this gateway
    if (!validateWriterToken(req)) {
      return new Response(
        JSON.stringify({
          error: "Unauthorized",
          message: "Writer authentication required to access this MCP Gateway",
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

    // 2. Parse the incoming request body to get target details
    const { targetPath, method, body: requestBody, headers: requestHeaders } = await req.json()

    if (!targetPath || !method) {
      return NextResponse.json(
        {
          error: "Missing parameters",
          message: "Both 'targetPath' and 'method' are required in the request body.",
        },
        { status: 400 },
      )
    }

    // Ensure the targetPath starts with a slash and is relative to /api
    const cleanedTargetPath = targetPath.startsWith("/") ? targetPath : `/${targetPath}`
    const fullTargetPath = `/api${cleanedTargetPath}`

    // Construct the URL for the internal API call
    // In a deployed environment, you'd use the full domain (e.g., `https://your-app.vercel.app`)
    // For local development, `req.nextUrl.origin` works.
    const internalApiUrl = `${req.nextUrl.origin}${fullTargetPath}`

    // 3. Prepare headers for the internal request
    // We'll forward most headers, but specifically ensure Authorization is passed
    const headersToForward: HeadersInit = {}
    req.headers.forEach((value, key) => {
      // Exclude host and connection headers as they are handled by fetch
      if (!["host", "connection"].includes(key.toLowerCase())) {
        headersToForward[key] = value
      }
    })

    // If the original request body had specific headers, merge them
    if (requestHeaders && typeof requestHeaders === "object") {
      Object.assign(headersToForward, requestHeaders)
    }

    // 4. Make the internal API call
    const internalApiResponse = await fetch(internalApiUrl, {
      method: method.toUpperCase(), // Ensure method is uppercase
      headers: headersToForward,
      body: requestBody ? JSON.stringify(requestBody) : undefined, // Only send body if present
      // Ensure credentials are not sent cross-origin if this were a different domain
      // For internal calls within the same app, this is usually fine.
      credentials: "omit",
    })

    // 5. Return the response from the internal API
    const responseBody = await internalApiResponse.text() // Get as text to handle various content types
    const contentType = internalApiResponse.headers.get("Content-Type") || "application/json"

    return new Response(responseBody, {
      status: internalApiResponse.status,
      statusText: internalApiResponse.statusText,
      headers: {
        "Content-Type": contentType,
        // Forward other relevant headers if needed, e.g., cache-control
        "Cache-Control": internalApiResponse.headers.get("Cache-Control") || "",
      },
    })
  } catch (error) {
    console.error("Error in MCP Gateway:", error)
    return NextResponse.json({ error: "Internal Server Error", message: (error as Error).message }, { status: 500 })
  }
}

// You can also add a GET method for basic health checks or instructions
export async function GET() {
  return NextResponse.json(
    {
      message: "MCP Gateway is running. Send a POST request with 'targetPath' and 'method' to route to internal APIs.",
      example: {
        url: "/api/mcp-gateway",
        method: "POST",
        body: {
          targetPath: "/redstones/my-redstone-key",
          method: "GET",
          // headers: { "X-Custom-Header": "value" }, // Optional: additional headers for the target API
          // body: { "someData": "for-post-put" } // Optional: body for POST/PUT requests to target API
        },
      },
    },
    { status: 200 },
  )
}
