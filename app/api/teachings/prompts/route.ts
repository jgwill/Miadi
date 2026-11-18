// POST /api/teachings/prompts   { step, text, note? }
//
// A steward saves a new version of the prompt one writing step reads (`miadi/teaching/miette-<step>` in the
// Ceremonial tracing project) and labels it production. Under the person's own sign-in, from the page only.
// Needs `teaching_steward`. Episode 573, S7.
import { noStore, refusedAsNotThePage } from "@/app/explorer/lib/access"
import { saveTeachingPrompt } from "@/app/teachings/lib/prompts"
import { stewardship } from "@/app/teachings/lib/stewardship"
import { identityOf, wheelFailure } from "@/lib/identity"
import { TEACHING_STEPS, type TeachingStep } from "@/packages/teachings/src/index"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

export async function POST(request: Request) {
  const identity = await identityOf(request).catch(() => null)
  if (!identity) return noStore({ error: "unauthorized", message: "Sign in first." }, 401)
  const notThePage = refusedAsNotThePage(request)
  if (notThePage) return notThePage
  if (!(await stewardship(identity)).steward) return noStore({ error: "forbidden", message: "Editing the prompts of the writing steps takes the right to steward teachings." }, 403)
  const body = (await request.json().catch(() => null)) as { step?: unknown; text?: unknown; note?: unknown } | null
  const step = TEACHING_STEPS.find((s) => s.step === body?.step)?.step as TeachingStep["step"] | undefined
  if (!step) return noStore({ error: "bad_request", message: "Name the step." }, 400)
  if (typeof body?.text !== "string") return noStore({ error: "bad_request", message: "Send the prompt's text." }, 400)
  try {
    const saved = await saveTeachingPrompt(step, body.text, identity.person.name, typeof body.note === "string" ? body.note.slice(0, 200) : undefined)
    if ("refused" in saved) return noStore({ error: "bad_request", message: saved.refused }, 400)
    return noStore({ step, version: saved.version }, 201)
  } catch (err) {
    return wheelFailure(err, "teachings prompt save")
  }
}
