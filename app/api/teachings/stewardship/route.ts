// GET  /api/teachings/stewardship            the circles and ceremonies a steward may choose among
// POST /api/teachings/stewardship            one steward act on one request:
//   { action: "hold",  request, where: { mode: "teachings" } | { mode: "ceremony", ceremony }
//                                    | { mode: "new-ceremony", circle, intention? } | { mode: "new-circle", name, intention? }, seat? }
//   { action: "say",   request }
//   { action: "stage", request, stage, host?, note? }
//   { action: "note",  request, note }
//   { action: "ask",   person, question, from, about?, revises? }   a request kept for a person who asked elsewhere
//
// Under the person's own sign-in, from the page only. `teaching_steward` for everything, `teaching_review` for a
// note and for moving a request between review and revision (lib/community/permissions.ts). Episode 573, S7.
import { noStore, refusedAsNotThePage } from "@/app/explorer/lib/access"
import { holdingOptions, steward, stewardship, type HoldWhere, type StewardAct } from "@/app/teachings/lib/stewardship"
import { identityOf, wheelFailure } from "@/lib/identity"
import { isRequestStage } from "@/packages/teachings/src/index"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

const text = (v: unknown) => (typeof v === "string" ? v : "")

export async function GET(request: Request) {
  const identity = await identityOf(request).catch(() => null)
  if (!identity) return noStore({ error: "unauthorized", message: "Sign in first." }, 401)
  if (!(await stewardship(identity)).steward) return noStore({ error: "forbidden", message: "Choosing where a request is held takes the right to steward teachings." }, 403)
  try {
    return noStore(await holdingOptions())
  } catch (err) {
    return wheelFailure(err, "teachings stewardship options")
  }
}

function whereOf(v: unknown): HoldWhere | null {
  const w = (v ?? {}) as Record<string, unknown>
  if (w.mode === "teachings") return { mode: "teachings" }
  if (w.mode === "ceremony" && text(w.ceremony)) return { mode: "ceremony", ceremony: text(w.ceremony) }
  if (w.mode === "new-ceremony" && text(w.circle)) return { mode: "new-ceremony", circle: text(w.circle), intention: text(w.intention) }
  if (w.mode === "new-circle" && text(w.name)) return { mode: "new-circle", name: text(w.name), intention: text(w.intention) }
  return null
}

export async function POST(request: Request) {
  const identity = await identityOf(request).catch(() => null)
  if (!identity) return noStore({ error: "unauthorized", message: "Sign in first." }, 401)
  const notThePage = refusedAsNotThePage(request)
  if (notThePage) return notThePage
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
  const bad = (message: string) => noStore({ error: "bad_request", message }, 400)
  const at = text(body?.request)
  if (!at && body?.action !== "ask") return bad("Name the request.")
  let act: StewardAct
  switch (body?.action) {
    case "ask":
      if (!text(body.person)) return bad("Name the person who asked.")
      act = { action: "ask", person: text(body.person), question: text(body.question), from: text(body.from), about: text(body.about), revises: text(body.revises) }
      break
    case "hold": {
      const where = whereOf(body.where)
      if (!where) return bad("Say where the request is held: the teachings' circle, a ceremony, a new ceremony in a circle, or a new circle.")
      act = { action: "hold", request: at, where, seat: body.seat !== false }
      break
    }
    case "say":
      act = { action: "say", request: at }
      break
    case "stage":
      if (!isRequestStage(body.stage)) return bad("That is not a stage a request passes through.")
      act = { action: "stage", request: at, stage: body.stage, host: text(body.host), note: text(body.note) }
      break
    case "note":
      act = { action: "note", request: at, note: text(body.note) }
      break
    default:
      return bad("Say what to do: hold, say, stage, note or ask.")
  }
  try {
    const result = await steward(identity, act)
    if (!result.ok) return noStore({ error: result.status === 403 ? "forbidden" : "refused", message: result.message }, result.status)
    return noStore(result, 200)
  } catch (err) {
    return wheelFailure(err, "teachings stewardship")
  }
}
