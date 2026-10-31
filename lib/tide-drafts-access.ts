import { isTrustedTailnetRequest } from "@/lib/api-gate"
import { mayWrite, personAccess } from "@/lib/api-access"
import { ceremonyReader } from "@/lib/ceremony-access"
import type { Identity } from "@/lib/identity"
import { seatedTarget, type DraftReach } from "@/lib/tide-drafts"
import { wheel } from "@/lib/wheel"

/**
 * Who reads /api/tide/drafts and who may withdraw a draft (jgwill/Miadi#691).
 *
 * Reach: a caller whose write would be admitted reads as the author (W1); any
 * other reader reads as an observer (W3). A withdrawal is a person's decision,
 * so it needs a named person with write reach: a person token or the /me cookie
 * whose role writes, or a tailnet person on a request the write gate admitted.
 * A writer token alone names nobody and withdraws nothing.
 */

export interface DraftPerson {
  id: string
  name: string
  via: "person" | "tailnet"
}

export async function draftReach(req: Request): Promise<DraftReach> {
  return (await mayWrite(req)) ? "author" : "observer"
}

export type WithdrawerAnswer =
  | { person: DraftPerson }
  | { refused: "read-only"; name: string }
  | { refused: "no person" }

/** The named person behind a withdrawal, judged as for the POST. */
export async function withdrawerOf(req: Request): Promise<WithdrawerAnswer> {
  const access = await personAccess(req, "POST").catch(() => null)
  if (access) {
    if (access.tier === "write") return { person: { id: access.identity.person.id, name: access.identity.person.name, via: "person" } }
    return { refused: "read-only", name: access.identity.person.name }
  }
  if (isTrustedTailnetRequest(req)) {
    const login = req.headers.get("tailscale-user-login")?.trim().toLowerCase()
    if (login) return { person: { id: login, name: req.headers.get("tailscale-user-name")?.trim() || login, via: "tailnet" } }
  }
  return { refused: "no person" }
}

/** The observer's person, when the request carries one. */
export async function observerOf(req: Request): Promise<Identity | null> {
  return (await personAccess(req).catch(() => null))?.identity ?? null
}

/**
 * The ceremony and circle addresses this person is seated in, out of `addresses`.
 * A wheel that cannot be asked opens nothing: the label stays hidden.
 */
export async function openableFor(identity: Identity | null, addresses: readonly string[]): Promise<Set<string>> {
  const open = new Set<string>()
  if (!identity || addresses.length === 0) return open
  const canRead = ceremonyReader(identity)
  await Promise.all(
    addresses.map(async (address) => {
      const target = seatedTarget(address)
      if (!target) return
      try {
        if (target.kind === "circle") {
          if (await canRead({ participants: [], circle_id: target.id })) open.add(address)
          return
        }
        const ceremony = await wheel().ceremonies.get(target.id)
        if (ceremony && (await canRead(ceremony))) open.add(address)
      } catch (err) {
        console.error("[tide/drafts] could not check a seat for", address, err instanceof Error ? err.message : err)
      }
    }),
  )
  return open
}
