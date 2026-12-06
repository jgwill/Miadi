// Stub for "@/lib/cockpit-viewer" in suites about another rule: no request carries a person the
// listing resolves, so no other account is offered or read. The listing has its own suite,
// tests/cockpit-accounts.test.mjs.
const unreachable = { reachable: false, reason: "not read in this suite" }
const sources = () => ({ viewer: null, nodes: async () => [], factory: { host: "test", user: "factory" }, reader: { reach: () => unreachable, read: async () => unreachable } })
export function viewerOf() {
  return null
}
export function listingSourcesFor() {
  return sources()
}
export async function requestListingSources() {
  return sources()
}
export function forgetSeatHolders() {}
