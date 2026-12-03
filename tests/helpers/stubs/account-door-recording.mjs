// Stub for "@/lib/account-door": every act is recorded in globalThis.__ownStartTest.acts and
// nothing leaves the process.
export class AccountDoorError extends Error {
  constructor(kind, message) {
    super(message)
    this.kind = kind
  }
}
export async function accountAct(user, act) {
  globalThis.__ownStartTest.acts.push({ user, ...act })
  return JSON.stringify({ session: act.name })
}
export async function accountRead() {
  return ""
}
