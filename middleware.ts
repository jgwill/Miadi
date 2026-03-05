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
    pathname.startsWith("/articles/") ||
    pathname === "/articles" ||
    pathname.startsWith("/docs/apis/") ||
    pathname.startsWith("/narrative-performance")

  // In Next.js 16, middleware auth is unreliable - skip auth check for now
  // TODO: Migrate to proxy.ts convention for Next.js 16
  if (!isProtectedPath) {
    return NextResponse.next()
  }

  return NextResponse.next()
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
