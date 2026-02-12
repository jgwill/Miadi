// Shared authentication utilities for Node.js API routes

export function validateToken(request: Request, requireWriter: boolean = false): boolean {
  // Get the Authorization header
  const authHeader = request.headers.get("Authorization")

  // Check if the header exists and starts with "Bearer "
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return false
  }

  // Extract the token
  const token = authHeader.substring(7) // Remove "Bearer " prefix

  // Check token based on requirements
  if (requireWriter) {
    // Writer operations: accept ITERAX_TOKEN_WRITER or THREEWAY_TOKEN
    return token === process.env.ITERAX_TOKEN_WRITER || token === process.env.THREEWAY_TOKEN
  } else {
    // Read operations: accept reader, writer, or threeway tokens
    return (
      token === process.env.ITERAX_TOKEN_READER ||
      token === process.env.ITERAX_TOKEN_WRITER ||
      token === process.env.THREEWAY_TOKEN
    )
  }
}

export function createAuthError() {
  return new Response(
    JSON.stringify({ error: "Unauthorized", message: "Valid authorization token required" }),
    {
      status: 401,
      headers: { "Content-Type": "application/json" }
    }
  )
}

export function createValidationError(message: string) {
  return new Response(
    JSON.stringify({ error: "Validation Error", message }),
    {
      status: 422,
      headers: { "Content-Type": "application/json" }
    }
  )
}
