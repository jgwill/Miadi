import { NextResponse, type NextRequest } from "next/server"
import {
  PORTAL_SESSION_COOKIE,
  PORTAL_SESSION_MAX_AGE,
  createPortalSessionToken,
  isValidPortalAuthorization,
  isValidPortalSession,
} from "@/lib/portal-auth"

export function proxy(request: NextRequest) {
  const hasSession = isValidPortalSession(request.cookies.get(PORTAL_SESSION_COOKIE)?.value)
  const hasBasicAuth = isValidPortalAuthorization(request.headers.get("authorization"))

  if (hasSession || hasBasicAuth) {
    const response = NextResponse.next()
    // Refreshing on each visit keeps the 30-day window sliding while the device is in use.
    const token = createPortalSessionToken()
    if (token) {
      response.cookies.set(PORTAL_SESSION_COOKIE, token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/review",
        maxAge: PORTAL_SESSION_MAX_AGE,
      })
    }
    return response
  }

  return new NextResponse("Review management credentials required.", {
    status: 401,
    headers: {
      "WWW-Authenticate": 'Basic realm="Miadi Review Manager", charset="UTF-8"',
      "Cache-Control": "no-store",
    },
  })
}

export const config = {
  matcher: ["/review/manage/:path*"],
}
