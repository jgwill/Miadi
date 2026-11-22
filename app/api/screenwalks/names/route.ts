// GET /api/screenwalks/names[?q=<words>][&state=unconfirmed|confirmed|corrected|as-heard]
// Every name as heard across the screenwalk registrations this person may see, with its likely name and where it is
// heard, for one confirmation pass. `q` matches the name heard, the likely name or the settled one, accents and case
// ignored. Settling a name is an act on its registration (`settle_name`). jgwill/Miadi#1016.
import { noStore } from "@/app/explorer/lib/access"
import { identityOf } from "@/lib/identity"
import { globalRights, listRegistrations, namesAcross, rightsFor } from "@/lib/screenwalk-registry"
import { NAME_STATES, type NameState } from "@/packages/episodic-memory-schema/src/screenwalk-registration"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

export async function GET(request: Request) {
  const identity = await identityOf(request).catch(() => null)
  if (!identity) return noStore({ error: "unauthorized", message: "Sign in first." }, 401)
  const rights = await globalRights(identity)
  const query = new URL(request.url).searchParams
  const state = query.get("state")
  if (state && !(NAME_STATES as readonly string[]).includes(state)) return noStore({ error: "bad_request", message: `state is ${NAME_STATES.join(", ")}.` }, 400)
  const visible = listRegistrations().filter((found) => {
    const r = rightsFor(rights, found.episodeFolder)
    return r.steward || r.reviewer
  })
  if (!visible.length && !rights.steward && !rights.reviewer && !rights.facilitates.size) {
    return noStore({ error: "forbidden", message: "Screenwalk registrations are seen by their stewards and reviewers." }, 403)
  }
  const q = query.get("q")?.trim().slice(0, 100) || undefined
  const names = namesAcross(visible, { ...(q ? { q } : {}), ...(state ? { state: state as NameState } : {}) })
  return noStore({ names, count: names.length })
}
