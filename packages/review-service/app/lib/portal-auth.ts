import { createHmac, timingSafeEqual } from "node:crypto"
import { cookies, headers } from "next/headers"

export const PORTAL_SESSION_COOKIE = "miadi_portal_session"
export const PORTAL_SESSION_MAX_AGE = 60 * 60 * 24 * 30

function safeEqual(left: string, right: string) {
  const length = Math.max(left.length, right.length)
  let mismatch = left.length ^ right.length

  for (let index = 0; index < length; index += 1) {
    mismatch |= (left.charCodeAt(index) || 0) ^ (right.charCodeAt(index) || 0)
  }

  return mismatch === 0
}

function sessionSecret() {
  const user = process.env.PORTAL_USER
  const password = process.env.PORTAL_PASSWORD
  if (!user || !password) return null
  // Deriving from the credentials means changing the password revokes every existing session.
  return `${user}:${password}:portal-session-v1`
}

function sign(payload: string, secret: string) {
  return createHmac("sha256", secret).update(payload).digest("base64url")
}

export function createPortalSessionToken() {
  const secret = sessionSecret()
  if (!secret) return null
  const expiresAt = String(Date.now() + PORTAL_SESSION_MAX_AGE * 1000)
  return `${expiresAt}.${sign(expiresAt, secret)}`
}

export function isValidPortalSession(token: string | undefined | null) {
  const secret = sessionSecret()
  if (!secret || !token) return false

  const separator = token.indexOf(".")
  if (separator < 0) return false

  const expiresAt = token.slice(0, separator)
  const signature = token.slice(separator + 1)
  if (!/^\d+$/.test(expiresAt) || Number(expiresAt) < Date.now()) return false

  const expected = Buffer.from(sign(expiresAt, secret))
  const received = Buffer.from(signature)
  return expected.length === received.length && timingSafeEqual(expected, received)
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
  if (isValidPortalAuthorization(requestHeaders.get("authorization"))) return

  const cookieStore = await cookies()
  if (isValidPortalSession(cookieStore.get(PORTAL_SESSION_COOKIE)?.value)) return

  throw new Error("Unauthorized")
}
