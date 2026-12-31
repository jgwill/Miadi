import type { NextRequest } from "next/server"
import { AnswerRefused } from "@miadi/plan-insight/answer"
import type { ActAsk } from "@miadi/plan-insight/reading"
import { changesOf, json, planWriteGate } from "@/lib/plan-room-gate"
import { planRooms } from "@/lib/plan-room-server"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

/** The body as a request to her, or null when it is not one. */
function askOf(body: Record<string, unknown> | null): ActAsk | null {
  if (!body || !(body.act === "carry" || body.act === "offered")) return null
  if (!(body.code === null || typeof body.code === "string") || (body.act === "offered") !== Boolean(body.code)) return null
  if (body.reading !== null && typeof body.reading !== "string") return null
  const changes = changesOf(body.changes)
  if (typeof body.words !== "string" || typeof body.text !== "string" || !changes) return null
  return { act: body.act, code: body.code, reading: body.reading, changes, words: body.words, text: body.text }
}

/**
 * POST /api/plans/<planning session>/acts: a person asks Miette to act toward the planning session.
 *
 * Nothing is typed into any pane here. The request is one line beside her reading, and her listener wakes
 * her on it; what she did comes back as a line of her own (jgwill/miadi-orchestration-kit#417). An act is
 * one her reading offers, by its code, or the person's own answer for her to carry when no plan dialog is
 * open. She never approves a plan.
 *
 * Body:
 *   act       "offered" | "carry"
 *   code      the code of the act in her reading, null for a carry
 *   reading   the file name of the reading the page showed, or null
 *   changes   the choices, for a carry
 *   words     the person's own words
 *   text      what is asked, as the person read it
 */
export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }): Promise<Response> {
  const { id } = await ctx.params
  const gate = await planWriteGate(req, id)
  if ("refused" in gate) return gate.refused
  const asked = askOf((await req.json().catch(() => null)) as Record<string, unknown> | null)
  if (!asked) return json({ error: "a request to her needs act, code, reading, changes, words and text" }, 400)
  try {
    return json(await planRooms().ask(id, { ...asked, by: gate.by }), 201)
  } catch (err) {
    if (err instanceof AnswerRefused) return json({ error: err.message, code: err.code }, err.status)
    return json({ error: err instanceof Error ? err.message : "she was not asked" }, 500)
  }
}
