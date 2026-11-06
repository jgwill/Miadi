/**
 * The viewer for the page being rendered, so the first paint already shows this person's menu. The
 * browser keeps it current from there (`components/nav/viewer.tsx`). Ref: jgwill/Miadi#318.
 */

import { cookies } from "next/headers"
import { ROLE_LABELS } from "@medicine-wheel/community-identity"
import { tierOfIdentity } from "@/lib/api-access"
import { IDENTITY_COOKIE, effectivePermissions, identityFromToken, type Identity } from "@/lib/identity"
import { trustedTailnetReader } from "@/lib/session"
import { NOBODY, type Viewer } from "./model"

/** Every page waits for this. A slow wheel must not hold them all, so past this the browser asks instead. */
const WAIT_MS = 1500

async function viewerOf(identity: Identity, trusted: boolean): Promise<Viewer> {
  const { person, system } = identity
  const tier: Viewer["tier"] = system ? (system === "writer" ? "write" : "read") : await tierOfIdentity(identity)
  const permissions = await effectivePermissions(identity)
  return { person: { name: person.name, roleLabel: ROLE_LABELS[person.role], shared: Boolean(system) }, permissions, tier, trusted }
}

export async function currentViewer(): Promise<Viewer> {
  const trusted = await trustedTailnetReader()
  const anonymous: Viewer = { ...NOBODY, trusted }
  // No cookie, no wheel: a visitor costs nothing here.
  const token = (await cookies()).get(IDENTITY_COOKIE)?.value?.trim()
  if (!token) return anonymous

  // Asked directly, not through currentIdentity, which answers null for a token it could not check:
  // a wheel outage must not read as signed out. Only a token that is truly no one's is anonymous.
  const unknown: Viewer = { ...anonymous, pending: "asking" }
  let timer: ReturnType<typeof setTimeout> | undefined
  const read = identityFromToken(token)
    .then((identity) => (identity ? viewerOf(identity, trusted) : anonymous))
    .catch(() => unknown)
  const late = new Promise<Viewer>((resolve) => {
    timer = setTimeout(() => resolve(unknown), WAIT_MS)
  })
  return Promise.race([read, late]).finally(() => clearTimeout(timer))
}
