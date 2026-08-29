import { NextResponse, type NextRequest } from "next/server"
import { isValidPortalAuthorization } from "@/lib/portal-auth"

export function proxy(request: NextRequest) {
  if (isValidPortalAuthorization(request.headers.get("authorization"))) {
    return NextResponse.next()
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
