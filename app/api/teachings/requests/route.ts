// POST /api/teachings/requests   { question, about?, how?, revises? }
//                                { say: "<the request's at>" }
//
// A person asks for a teaching: what they want explained, kept exact with who and when in the
// teachings' episode (teachings/requests.jsonl) before anything else is tried, then said as their
// own words in that episode's circle so the agents hear it, then committed by path in one commit.
// `say` says again, with the same words, a request of the person's that the circle has not heard.
// `revises` names a teaching that exists (`<episode folder or number>/<slug>`): the request asks that it be revised.
// Only the page writes here, under the person's sign-in.
// Episode 573, rispecs/teachings/teachings.rispec.md, scenario S2.
import { noStore, refusedAsNotThePage } from "@/app/explorer/lib/access"
import { keepLine, landRequests, readRequests, speakRequest, teachingsRoot } from "@/app/teachings/lib/teachings"
import { listTeachings, resolveTeachingRef, teachingRef, teachingRequest } from "@/packages/teachings/src/index"
import { identityOf } from "@/lib/identity"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

export async function POST(request: Request) {
  const identity = await identityOf(request).catch(() => null)
  if (!identity) return noStore({ error: "unauthorized", message: "Sign in first." }, 401)
  const notThePage = refusedAsNotThePage(request)
  if (notThePage) return notThePage
  const body = (await request.json().catch(() => null)) as { question?: unknown; about?: unknown; how?: unknown; say?: unknown; revises?: unknown } | null
  const person = { id: identity.person.id, name: identity.person.name }

  if (typeof body?.say === "string") {
    const own = readRequests().find((r) => r.at === body.say && r.person.id === person.id)
    if (!own) return noStore({ error: "not_found", message: "That request is not kept here." }, 404)
    if (own.circle?.state === "spoken") return noStore({ error: "conflict", message: "The circle already heard this request." }, 409)
    const heard = await speakRequest(identity, own)
    keepLine({ said: own.at, at: new Date().toISOString(), circle: heard })
    const landing = await landRequests(`teachings: ${person.name} said a request again`)
    return noStore({ circle: heard, landing })
  }

  // A request that revises a teaching names one the section holds, kept as `<episode folder>/<slug>`.
  let revises: string | undefined
  if (typeof body?.revises === "string" && body.revises.trim()) {
    const found = resolveTeachingRef(listTeachings(teachingsRoot()), body.revises)
    if (!found) return noStore({ error: "not_found", message: "That teaching is not in the section, so a request cannot revise it." }, 404)
    revises = teachingRef(found)
  }
  const made = teachingRequest({ ...(body ?? {}), revises }, person)
  if ("refused" in made) return noStore({ error: "bad_request", message: made.refused }, 400)
  const kept = { ...made.request, how: body?.how === "dictated" ? ("dictated" as const) : ("typed" as const) }
  keepLine(kept)
  const heard = await speakRequest(identity, kept)
  keepLine({ said: kept.at, at: new Date().toISOString(), circle: heard })
  const landing = await landRequests(`teachings: ${person.name} asked for a teaching`)
  return noStore({ request: { ...kept, circle: heard }, landing }, 201)
}
