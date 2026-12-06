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
// The start gate as lib/session-gate.ts decides it in another account (mayStartOn): the own seat,
// or an agent whose person lets it start and holds the account as their own seat.
export const START_REASON = "A session is started in one's own account, or by an agent whose person lets it start there."
export async function startGate() {
  const g = globalThis.__ownStartTest.gate
  if (!g.ok) return g
  const agentMay = g.agent_of?.start === true && g.agent_of.person_holds === "own"
  if (g.other && (g.agent_of ? !agentMay : g.capability !== "own")) {
    return { ok: false, response: Response.json({ state: "refused", reason: START_REASON, error: START_REASON }, { status: 403 }) }
  }
  return g
}
export function gateDecision() {
  return "allow"
}
