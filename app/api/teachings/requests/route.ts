// POST /api/teachings/requests   { question, about? }
//
// A person asks for a teaching: what they want explained, kept exact with who and when in the
// teachings' episode (teachings/requests.jsonl), committed by path, and said as their own words in
// that episode's circle so the agents hear it. Only the page writes here, under the person's sign-in.
// Episode 573, rispecs/teachings/teachings.rispec.md, scenario S2.
import { noStore, refusedAsNotThePage } from "@/app/explorer/lib/access"
import { keepAndLandRequest, speakRequest } from "@/app/teachings/lib/teachings"
import { teachingRequest } from "@/packages/teachings/src/index"
import { identityOf } from "@/lib/identity"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

export async function POST(request: Request) {
  const identity = await identityOf(request).catch(() => null)
  if (!identity) return noStore({ error: "unauthorized", message: "Sign in first." }, 401)
  const notThePage = refusedAsNotThePage(request)
  if (notThePage) return notThePage
  const body = (await request.json().catch(() => null)) as { question?: unknown; about?: unknown } | null
  const made = teachingRequest(body ?? {}, { id: identity.person.id, name: identity.person.name })
  if ("refused" in made) return noStore({ error: "bad_request", message: made.refused }, 400)
  const heard = await speakRequest(identity, made.request)
  const kept = { ...made.request, circle: heard }
  const landing = await keepAndLandRequest(kept)
  return noStore({ request: kept, landing }, 201)
}
