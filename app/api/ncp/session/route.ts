import { NextResponse } from "next/server"
import { bearerToken } from "@/lib/api-tokens"
import { tierOfToken } from "@/lib/api-access"
import { NCP_SESSION_COOKIE } from "@/app/ncp/lib/auth"

export const dynamic = "force-dynamic"

/**
 * Exchange a bearer token for an HttpOnly cookie, so the studio's server actions
 * can check the same credential the REST routes check. The token never reaches
 * page HTML or client JavaScript.
 */
export async function POST(request: Request) {
  const token = bearerToken(request)
  const reach = await tierOfToken(token)
  if (!reach) {
    return NextResponse.json({ error: "a reader or writer token is required, or a person's token whose role reaches the API" }, { status: 401 })
  }
  const tier = reach === "write" ? "writer" : "reader"
  const response = NextResponse.json({ tier })
  response.cookies.set({
    name: NCP_SESSION_COOKIE,
    value: token as string,
    httpOnly: true,
    sameSite: "lax",
    secure: new URL(request.url).protocol === "https:",
    path: "/",
    // A month: long enough that an author is not re-entering a token every day,
    // short enough that a forgotten browser stops being an author eventually.
    maxAge: 60 * 60 * 24 * 30,
  })
  return response
}

/** Forget the credential in this browser. */
export async function DELETE(request: Request) {
  const response = NextResponse.json({ tier: null })
  response.cookies.set({
    name: NCP_SESSION_COOKIE,
    value: "",
    httpOnly: true,
    sameSite: "lax",
    secure: new URL(request.url).protocol === "https:",
    path: "/",
    maxAge: 0,
  })
  return response
}

/** What this browser currently carries. */
export async function GET(request: Request) {
  const cookieHeader = request.headers.get("cookie") ?? ""
  const match = cookieHeader.split(/;\s*/).find((part) => part.startsWith(`${NCP_SESSION_COOKIE}=`))
  const token = match ? decodeURIComponent(match.slice(NCP_SESSION_COOKIE.length + 1)) : null
  const reach = await tierOfToken(token)
  return NextResponse.json({
    tier: reach === "write" ? "writer" : reach === "read" ? "reader" : null,
  })
}
