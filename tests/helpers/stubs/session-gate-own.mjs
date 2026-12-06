// Stub for "@/lib/session-gate" in tests/own-account-start.test.mjs: the gate answers what the
// test set in globalThis.__ownStartTest.gate, so the route's own-account branch is what is read.
// The gate has its own suite, tests/session-gate.test.mjs.
export const WITNESS_REFUSAL = "witness: observe only"
export async function sessionGate() {
  return globalThis.__ownStartTest.gate
}
export async function factorySeatDenied() {
  return null
}
export function gateDecision() {
  return "allow"
}
