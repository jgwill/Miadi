// Stub for "@/lib/session-gate" in tests/account-team-start-route.test.mjs: the start gate answers
// what the test's table says of the account asked for, and records each question.
export const WITNESS_REFUSAL = "witness: observe only"
const HERE = { host: "test", user: "factory" }
const refused = (status) => ({ ok: false, response: Response.json({ error: "refused by the gate" }, { status }) })
export async function sessionGate() {
  return refused(404)
}
export async function factorySeatDenied() {
  return null
}
export async function startGate(_request, target = {}) {
  const t = globalThis.__accountStartTest
  t.asked.push(target)
  if (!target.account) return t.here ? { ok: true, viewer: t.viewer, account: HERE, other: false, capability: "session_full", granted: true } : refused(403)
  const capability = t.accounts[target.account]
  if (!capability) return refused(404)
  if (!(target.team ? ["own", "session_full"] : ["own"]).includes(capability)) return refused(403)
  const [user, host] = target.account.split("@")
  return { ok: true, viewer: t.viewer, account: { host, user }, other: true, capability, granted: capability !== "own" }
}
export function gateDecision() {
  return "allow"
}
