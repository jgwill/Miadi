/**
 * Stub for @/lib/identity in the ceremony answer route test
 * (tests/turn-response-route.test.mjs). The caller is the person named in the
 * `x-test-person` header, looked up in globalThis.__ceremonyTest.people.
 */
import { NextResponse } from "next/server"

export async function requireIdentity(request) {
  const id = request.headers.get("x-test-person")
  const person = id ? globalThis.__ceremonyTest.people[id] : null
  if (!person) return { response: NextResponse.json({ error: "Sign in" }, { status: 401 }) }
  return { identity: { person } }
}

export async function audit(identity, action, target, detail) {
  globalThis.__ceremonyTest.audits.push({ action, target, detail })
}

export function wheelFailure(err) {
  return NextResponse.json({ error: String(err?.message ?? err) }, { status: 502 })
}
