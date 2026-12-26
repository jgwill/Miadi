/**
 * Who this app opens the inquiry shelf's issues as: the GitHub account gh
 * answers as for the shelf, where its credential comes from (by the variable's
 * name, never its value) and whether that account may push. GET /api/research
 * carries it, as the connector's /health and journal do (jgwill/Miadi#1260).
 *
 * gh takes MIADI_INQUIRY_GITHUB_TOKEN when the service's environment has it,
 * else its own store, which on gaia is a keyring locked after every reboot.
 * The check is two reads on GitHub, made at most every ten minutes while it is
 * ok and every minute while it is not.
 */

import { resolveChronicleEnv, shelfGithubIdentity, type ShelfGithubIdentity } from "@miadi/inquiry-weave"

export const IDENTITY_TTL_MS = 10 * 60_000
export const IDENTITY_RETRY_MS = 60_000

type Check = () => Promise<ShelfGithubIdentity>

const defaultCheck: Check = () => shelfGithubIdentity({ repo: resolveChronicleEnv().repo })

let held: { at: number; value: ShelfGithubIdentity } | undefined
let pending: Promise<ShelfGithubIdentity> | undefined

/** The last reading while it is fresh, else a new one; calls that arrive together share it. */
export function shelfIdentityCached(options: { now?: number; check?: Check } = {}): Promise<ShelfGithubIdentity> {
  const now = options.now ?? Date.now()
  if (held && now - held.at < (held.value.state === "ok" ? IDENTITY_TTL_MS : IDENTITY_RETRY_MS)) return Promise.resolve(held.value)
  pending ??= (options.check ?? defaultCheck)()
    .then((value) => {
      held = { at: now, value }
      return value
    })
    .finally(() => {
      pending = undefined
    })
  return pending
}

/** For tests: forget the last reading. */
export function resetShelfIdentity(): void {
  held = undefined
  pending = undefined
}
