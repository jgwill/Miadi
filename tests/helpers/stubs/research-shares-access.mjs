// Stands in for @/lib/api-access in the shelf share route tests: `x-test-person` names one of
// globalThis.__sharesTest.people (absent: not signed in), who carries their own tier (jgwill/Miadi#1005).
export async function personAccess(request) {
  const id = request.headers.get("x-test-person")
  const p = id ? globalThis.__sharesTest.people[id] : undefined
  if (!p) return null
  return { identity: { person: { id: p.id, name: p.name, role: p.role }, system: false }, tier: p.tier }
}

export async function mayWrite(request) {
  return (await personAccess(request))?.tier === "write"
}

export async function tierOfRole(role) {
  return role === "admin" ? "write" : null
}
