import { NextResponse } from "next/server"
import type { NextRequest } from "next/server"

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl

  // Skip authentication for API routes
  if (pathname.startsWith("/api/")) {
    return NextResponse.next()
  }

  // Check if the path should be protected
  const isProtectedPath =
    pathname.startsWith("/c/") ||
    pathname.startsWith("/admin/") ||
    pathname.startsWith("/docs/apis/") ||
    pathname.startsWith("/narrative-performance")

  // If the path is not protected, allow access
  if (!isProtectedPath) {
    return NextResponse.next()
  }

  // For protected paths, check authentication
  const basicAuth = request.headers.get("authorization")

  // Check if credentials are provided
  if (basicAuth) {
    const authValue = basicAuth.split(" ")[1]
    const [user, password] = atob(authValue).split(":")

    // Check if credentials match environment variables
    if (user === process.env.PORTAL_USER && password === process.env.PORTAL_PASSWORD) {
      return NextResponse.next()
    }
  }

  // Return response that requires authentication for protected paths
  return new NextResponse("Authentication required", {
    status: 401,
    headers: {
      "WWW-Authenticate": 'Basic realm="Secure Area"',
    },
  })
}

// Apply middleware to all routes except API routes and static files
export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * 1. /api routes (which use their own authentication)
     * 2. /_next (internal Next.js routes)
     * 3. /_static (static files)
     * 4. /_vercel (Vercel system files)
     * 5. /favicon.ico, /robots.txt, etc.
     */
    "/((?!api|_next|_static|_vercel|favicon.ico|robots.txt).*)",
  ],
}
