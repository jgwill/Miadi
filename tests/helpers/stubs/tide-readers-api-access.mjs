// Stands in for @/lib/api-access in the draft-reader route tests (jgwill/Miadi#1023).
// `x-test-person` names one of globalThis.__readersTest.people, who carries their own tier
// (null: a role that reads nothing through the API). `x-test-writer: 1` is the writer token.
const person = (request) => globalThis.__readersTest.people[request.headers.get("x-test-person") ?? ""]
const writer = (request) => request.headers.get("x-test-writer") === "1"
const answer = (status, body) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } })

export async function personAccess(request) {
  const p = person(request)
  return p ? { identity: { person: { id: p.id, name: p.name, role: p.role } }, tier: p.tier } : null
}

export async function requireApiAccess(request, options = {}) {
  const p = person(request)
  if (writer(request)) return null
  if (!p || !p.tier) return answer(p ? 403 : 401, { error: p ? "Forbidden" : "Unauthorized" })
  if (options.write && p.tier !== "write") return answer(403, { error: "Forbidden" })
  return null
}

export async function isWriterRequest(request) {
  return writer(request) || person(request)?.tier === "write"
}

export async function mayWrite(request) {
  return isWriterRequest(request)
}
