/**
 * Gets the authentication token for API requests
 * This function centralizes token retrieval logic
 */
export function validateWriterToken(request: Request): boolean {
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
