import { NextResponse } from "next/server";
import { endMediaSignIn } from "@/lib/media-sign-in";
import { audit, cookieToken, identityOf, withIdentityCookie, withoutIdentityCookie, wheelFailure } from "@/lib/identity";

export const runtime = "nodejs";

/**
 * Sign in with a token: the browser gets an httpOnly cookie carrying it. The
 * token is never echoed back. DELETE signs out, of the media host too, and so
 * does a sign-in that replaces another person's.
 */
export async function POST(request: Request) {
  let token: unknown;
  try {
    token = ((await request.json()) as { token?: unknown })?.token;
  } catch {
    return NextResponse.json({ error: "Body must be JSON with a token" }, { status: 400 });
  }
  if (typeof token !== "string" || !token.trim()) {
    return NextResponse.json({ error: "token is required" }, { status: 400 });
  }
  try {
    const probe = new Request(request.url, { headers: { authorization: `Bearer ${token.trim()}` } });
    const identity = await identityOf(probe);
    if (!identity) return NextResponse.json({ error: "Unknown or revoked token" }, { status: 401 });
    if (cookieToken(request) !== token.trim()) await endMediaSignIn(request);
    await audit(identity, "session.signed_in", { type: "person", id: identity.person.id }, { via: "cookie", ...(identity.credential ? { credential: identity.credential.id } : {}), ...(identity.system ? { system: identity.system } : {}) }, request);
    const res = NextResponse.json({ person: identity.person, ...(identity.system ? { system: identity.system } : {}) }, { headers: { "cache-control": "no-store" } });
    return withIdentityCookie(res, request, token.trim());
  } catch (err) {
    return wheelFailure(err, "identity/login");
  }
}

export async function DELETE(request: Request) {
  await endMediaSignIn(request);
  const identity = await identityOf(request).catch(() => null);
  if (identity) await audit(identity, "session.signed_out", { type: "person", id: identity.person.id }, undefined, request);
  return withoutIdentityCookie(NextResponse.json({ signed_out: true }));
}
