import { isTrustedTailnetRequest } from "@/lib/api-gate"
import { identityOf } from "@/lib/identity"
import type { TeamChangeActor } from "@/lib/factory-teams"
import type { NextRequest } from "next/server"

/** Whose request changed or started a session on a team: the token's person, else the tailnet person, else the writer token. */
export async function teamActorOf(req: NextRequest): Promise<TeamChangeActor> {
  const identity = await identityOf(req).catch(() => null)
  if (identity && !identity.system) return { kind: "person", id: identity.person.id, name: identity.person.name }
  if (isTrustedTailnetRequest(req)) {
    const login = req.headers.get("tailscale-user-login")?.trim().toLowerCase()
    if (login) return { kind: "tailnet", id: login, name: req.headers.get("tailscale-user-name")?.trim() || login }
  }
  return { kind: "writer token" }
}
