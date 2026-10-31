// Stands in for @/lib/api-access in route tests: `x-test-tier` names the tier (absent: not signed in).
export async function personAccess(request) {
  const tier = request.headers.get("x-test-tier")
  if (!tier) return null
  return { identity: { person: { id: "person:guillaume", name: "Guillaume" }, system: false }, tier }
}
