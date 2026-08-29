import { headers } from "next/headers"

function safeEqual(left: string, right: string) {
  const length = Math.max(left.length, right.length)
  let mismatch = left.length ^ right.length

  for (let index = 0; index < length; index += 1) {
    mismatch |= (left.charCodeAt(index) || 0) ^ (right.charCodeAt(index) || 0)
  }

  return mismatch === 0
}

export function isValidPortalAuthorization(authorization: string | null) {
  const expectedUser = process.env.PORTAL_USER
  const expectedPassword = process.env.PORTAL_PASSWORD
  if (!expectedUser || !expectedPassword || !authorization?.startsWith("Basic ")) {
    return false
  }

  try {
    const decoded = Buffer.from(authorization.slice(6), "base64").toString("utf8")
    const separator = decoded.indexOf(":")
    if (separator < 0) return false

    return (
      safeEqual(decoded.slice(0, separator), expectedUser) &&
      safeEqual(decoded.slice(separator + 1), expectedPassword)
    )
  } catch {
    return false
  }
}

export async function requirePortalAuthorization() {
  const requestHeaders = await headers()
  if (!isValidPortalAuthorization(requestHeaders.get("authorization"))) {
    throw new Error("Unauthorized")
  }
}
