// Stands in for @/lib/api-access in the prepared-session route tests (jgwill/Miadi#1022).
// `x-test-person` names one of globalThis.__preparedTest.people, who carries their own tier.
// `x-test-writer: 1` is the writer token: it writes and names nobody.
const person = (request) => globalThis.__preparedTest.people[request.headers.get("x-test-person") ?? ""]
const writer = (request) => request.headers.get("x-test-writer") === "1"
const answer = (status, body) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } })

export async function personAccess(request) {
  const p = person(request)
  return p ? { identity: { person: { id: p.id, name: p.name, role: p.role } }, tier: p.tier } : null
}

export async function requireApiAccess(request, options = {}) {
  const p = person(request)
  if (writer(request)) return null
  if (!p) return answer(401, { error: "Unauthorized" })
  if (options.write && p.tier !== "write") return answer(403, { error: "Forbidden", message: `${p.name} may not write` })
  return null
}

export async function mayWrite(request) {
  return writer(request) || person(request)?.tier === "write"
}

export async function isWriterRequest(request) {
  return writer(request) || person(request)?.tier === "write"
}
