/**
 * Builds the absolute origin the caller reached us on, so the API can return a
 * full, clickable URL a human can open for a review.
 */
export function getOrigin(req: Request): string {
  const h = req.headers
  const forwardedHost = h.get("x-forwarded-host") ?? h.get("host")
  const forwardedProto = h.get("x-forwarded-proto") ?? "https"
  if (forwardedHost) return `${forwardedProto}://${forwardedHost}`

  // Fallbacks for server-side contexts without forwarded headers.
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
  }
  try {
    return new URL(req.url).origin
  } catch {
    return ""
  }
}

export function reviewPath(id: string): string {
  return `/review/${id}`
}
