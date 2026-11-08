// POST /api/chronicle/staging/<slug>/answers   { file, part, text, how }
//                                              { say: "<the answer's at>" }
//
// A person's answer to one part of an exploration: kept exact, with who and when, in that
// folder's answers.jsonl, committed by path, and spoken as their own turn in the staging
// ceremony. The words are the person's, so only the page writes here, under their sign-in.
// If the circle or the landing fails, the words stay in the file and the answer says so, and
// `say` tries the circle again for an answer it has not heard, with the same words.
// Ref: jgwill/Miadi#966.
import { atTheDoor, noStore, refusedAsNotThePage } from "@/app/explorer/lib/access"
import { keepAndLand, speakInTheCircle, stagingRoot } from "@/app/explorer/lib/staging"
import { answerProblem, explorationDir, readAnswers } from "@/lib/staging-read.mjs"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

type Context = { params: Promise<{ slug: string }> }

export async function POST(request: Request, { params }: Context) {
  const door = await atTheDoor(request)
  if (door.response) return door.response
  const notThePage = refusedAsNotThePage(request)
  if (notThePage) return notThePage
  const { slug } = await params
  const dir = explorationDir(stagingRoot(), slug)
  if (!dir) return noStore({ error: "not_found", message: "No such exploration." }, 404)
  const body = (await request.json().catch(() => null)) as { file?: unknown; part?: unknown; text?: unknown; how?: unknown; say?: unknown } | null
  if (typeof body?.say === "string") {
    const owed = (readAnswers(dir) as { at: string; by?: { id?: string }; file: string; part: string; text: string; circle?: { state?: string } }[]).find((a) => a.at === body.say && a.by?.id === door.identity.person.id)
    if (!owed) return noStore({ error: "not_found", message: "That answer is not kept here." }, 404)
    if (owed.circle?.state === "spoken") return noStore({ error: "conflict", message: "The circle already heard this answer." }, 409)
    const heard = await speakInTheCircle(door.identity, { slug, file: owed.file, part: owed.part, text: owed.text })
    const landing = await keepAndLand(dir, slug, door.identity.person.name, { said: owed.at, at: new Date().toISOString(), circle: heard })
    return noStore({ circle: heard, landing })
  }
  const problem = answerProblem(dir, { file: body?.file, part: body?.part, text: body?.text })
  if (problem) return noStore({ error: "bad_request", message: problem }, 400)
  const { file, part, text } = body as { file: string; part: string; text: string }
  const person = door.identity.person
  const heard = await speakInTheCircle(door.identity, { slug, file, part, text })
  const answer = {
    at: new Date().toISOString(),
    by: { id: person.id, name: person.name },
    file,
    part,
    how: body?.how === "dictated" ? "dictated" : "typed",
    text,
    circle: heard,
  }
  const landing = await keepAndLand(dir, slug, person.name, answer)
  return noStore({ answer, landing }, 201)
}
