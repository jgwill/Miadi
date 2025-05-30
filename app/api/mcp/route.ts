import { type NextRequest, NextResponse } from "next/server"
// Assuming @vercel/mcp-adapter provides a function to handle requests
// You might need to adjust the import path based on the actual package structure.
// For demonstration, let's assume it exports a default function or a named 'handleRequest'.
import { handleRequest } from "@vercel/mcp-adapter" // This import is illustrative

// Set the runtime to 'edge' for optimal performance for API services
export const runtime = "edge"

export async function POST(req: NextRequest) {
  try {
    // The handleRequest function from @vercel/mcp-adapter will process the incoming request
    // and return a Response object suitable for the client.
    const response = await handleRequest(req)
    return response
  } catch (error) {
    console.error("Error handling MCP request:", error)
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 })
  }
}

// You might also need to handle other HTTP methods if the MCP adapter supports them,
// but POST is typically used for server-to-server communication.
export async function GET(req: NextRequest) {
  return NextResponse.json({ message: "MCP Server is running. Send a POST request." }, { status: 200 })
}
