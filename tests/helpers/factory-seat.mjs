/**
 * Who holds the factory's account in a suite that resolves people from globalThis.__testWheelNodes
 * (tests/helpers/stubs/wheel-people.mjs). A signed-in person reaches the factory's sessions by
 * their own seat or by a relation (lib/session-gate.ts, jgwill/Miadi#1165), so a suite about a
 * permission of the own seat says whose seat it is before each request.
 */
import { hostname, userInfo } from "node:os"

/** The account the test process runs in, as lib/cockpit-accounts.ts `factoryAccount()` reads it. */
export const FACTORY_ACCOUNT = { host: (hostname().split(".")[0] ?? "").toLowerCase(), user: userInfo().username }

/**
 * Makes one person the holder of the factory's account and nobody else, then drops what the
 * viewer's module read before. `viewer` is the imported lib/cockpit-viewer.ts.
 */
export function seatHolderIs(id, viewer) {
  for (const node of Object.values(globalThis.__testWheelNodes ?? {})) {
    if (node.id === id) node.metadata.local_accounts = [FACTORY_ACCOUNT]
    else delete node.metadata.local_accounts
  }
  viewer.forgetSeatHolders()
}
