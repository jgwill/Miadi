// Stands in for @/lib/identity in the person resolve test (jgwill/Miadi#1058): the wheel's seat
// holders are globalThis.__personTest.nodes, with an email each, which no answer may carry.
export async function seatHolderNodes() {
  if (globalThis.__personTest.wheelDown) throw new Error("the wheel did not answer")
  return globalThis.__personTest.nodes
}
export async function identityFromToken() {
  return null
}
export const IDENTITY_COOKIE = "miadi_identity"
export const may = () => false
