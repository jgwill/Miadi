// POST /api/teachings/answers   { episode, slug, paragraph, stance, note?, how? }
//
// A reader answers one paragraph of a teaching "makes sense" or "does not make sense", with a note: the practice
// the first teaching teaches, done on the teaching itself. The answer is kept exact, with who and when, beside the
// teaching (teachings/<slug>.answers.jsonl) before anything else is tried, then said in the teachings' circle so
// the teacher hears it, then committed by path. A person's latest answer to a paragraph counts. Only the page
// writes here, under the person's sign-in. Episode 573, rispecs/teachings/teachings.rispec.md.
import path from "node:path"
import { noStore, refusedAsNotThePage } from "@/app/explorer/lib/access"
import { landAnswers, speakAnswer, teachingsRoot } from "@/app/teachings/lib/teachings"
import { findTeaching, keepParagraphAnswer, paragraphAnswer } from "@/packages/teachings/src/index"
import { identityOf } from "@/lib/identity"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

export async function POST(request: Request) {
  const identity = await identityOf(request).catch(() => null)
  if (!identity) return noStore({ error: "unauthorized", message: "Sign in first." }, 401)
  const notThePage = refusedAsNotThePage(request)
  if (notThePage) return notThePage
  const body = (await request.json().catch(() => null)) as { episode?: unknown; slug?: unknown; paragraph?: unknown; stance?: unknown; note?: unknown; how?: unknown } | null
  if (typeof body?.episode !== "string" && typeof body?.episode !== "number") return noStore({ error: "bad_request", message: "Name the teaching's episode." }, 400)
  if (typeof body?.slug !== "string") return noStore({ error: "bad_request", message: "Name the teaching." }, 400)
  const root = teachingsRoot()
  const teaching = findTeaching(root, body.episode, body.slug)
  if (!teaching) return noStore({ error: "not_found", message: "No such teaching." }, 404)
  const person = { id: identity.person.id, name: identity.person.name }
  const made = paragraphAnswer(body, teaching, person)
  if ("refused" in made) return noStore({ error: "bad_request", message: made.refused }, 400)
  const dir = path.join(root, teaching.episode)
  keepParagraphAnswer(dir, teaching.slug, made.answer)
  const heard = await speakAnswer(identity, teaching, made.answer)
  keepParagraphAnswer(dir, teaching.slug, { said: made.answer.at, at: new Date().toISOString(), circle: heard })
  const landing = await landAnswers(teaching, `teachings: ${person.name} answered paragraph ${made.answer.paragraph + 1} of ${teaching.slug}`)
  return noStore({ answer: { ...made.answer, circle: heard }, landing }, 201)
}
