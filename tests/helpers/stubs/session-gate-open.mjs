// Stub for "@/lib/session-gate" in suites about another rule (drafts, prepared sessions, the
// transcript's text): every request is the service's own caller on the factory's account, so
// the route's own gates decide as before. The gate has its own suite, tests/session-gate.test.mjs.
export const WITNESS_REFUSAL = "witness: observe only"
const open = () => ({ ok: true, viewer: null, account: { host: "test", user: "factory" }, other: false, capability: null, granted: false })
export async function sessionGate() {
  return open()
}
export async function factorySeatDenied() {
  return null
}
export async function startGate() {
  const { ok, viewer, account, other } = open()
  return { ok, viewer, account, other }
}
export function gateDecision() {
  return "allow"
}
