/**
 * Pressing a person's answer in the plan dialog of a live agent.
 *
 * Each step reads the screen before the next one and stops when the screen is not what the step expects.
 * Enter is pressed once: a second Enter could answer the question that follows. The keys go through the
 * caller's own `deps`, so this module opens no terminal and holds no permission of its own.
 */

import { createHash } from "node:crypto"
import { boxHolds, composeAnswer, parsePlanDialog, type AnswerRequest, type DialogKind, type PlanDialog, type PlanReading } from "./reading"

/** The longest answer: the dialog's box must show it whole before Enter is pressed. */
export const ANSWER_MAX = 3_000

export type RefusalCode = "no_dialog" | "changed" | "typed" | "no_choice" | "words" | "too_long" | "not_moved" | "not_shown" | "not_running"

/** Nothing was sent. The message is a sentence for the person, `status` the HTTP status that says it. */
export class AnswerRefused extends Error {
  constructor(message: string, readonly status: number, readonly code: RefusalCode) {
    super(message)
    this.name = "AnswerRefused"
  }
}

export interface AnswerDeps {
  screen: (pane: string) => Promise<string>
  key: (pane: string, key: "Up" | "Down" | "Enter") => Promise<unknown>
  type: (pane: string, text: string) => Promise<unknown>
  wait: (ms: number) => Promise<void>
}

/** What a person was shown: the plan version and the choices. An answer carries it back, so it answers that plan and no other. */
export function dialogFingerprint(dialog: PlanDialog, plan: string | null): string {
  return createHash("sha256").update(JSON.stringify([dialog.plan_file, plan, dialog.options.map((o) => [o.n, o.kind, o.kind === "change" ? "" : o.text])])).digest("hex").slice(0, 16)
}

/** Reads the screen until `ok`, for at most `tries` readings. */
async function until(deps: AnswerDeps, pane: string, ok: (d: PlanDialog | null) => boolean, tries = 12): Promise<PlanDialog | null | undefined> {
  for (let i = 0; i < tries; i += 1) {
    const d = parsePlanDialog(await deps.screen(pane))
    if (ok(d)) return d
    await deps.wait(150)
  }
  return undefined
}

/** Move to one choice of the open dialog, type into it when it takes words, and press Enter once. */
export async function answerDialog(input: { pane: string; plan: string | null; expect: string; option: number; text: string | null }, deps: AnswerDeps): Promise<{ kind: DialogKind; closed: boolean }> {
  const shown = parsePlanDialog(await deps.screen(input.pane))
  if (!shown) throw new AnswerRefused("Nothing was sent: the plan is no longer waiting on that screen.", 409, "no_dialog")
  if (dialogFingerprint(shown, input.plan) !== input.expect) throw new AnswerRefused("Nothing was sent: the plan or its choices changed since this page showed them. Read it again.", 409, "changed")
  const target = shown.options.find((o) => o.n === input.option)
  // A send that stopped after typing left this same answer in the box: it is sent, not typed twice.
  const there = target?.kind === "change" && Boolean(input.text) && boxHolds(shown.typed, input.text ?? "")
  if (shown.typed && !there) throw new AnswerRefused("Nothing was sent: somebody has words typed in that dialog already.", 409, "typed")
  if (!target) throw new AnswerRefused("That dialog has no such choice.", 400, "no_choice")
  if ((target.kind === "change") !== Boolean(input.text)) throw new AnswerRefused(target.kind === "change" ? "Say what to change." : "That choice takes no words.", 400, "words")

  const at = shown.options.findIndex((o) => o.selected)
  const to = shown.options.indexOf(target)
  for (let i = 0; i < Math.abs(to - at); i += 1) {
    await deps.key(input.pane, to > at ? "Down" : "Up")
    await deps.wait(120)
  }
  if (!(await until(deps, input.pane, (d) => Boolean(d?.options.find((o) => o.n === input.option)?.selected)))) throw new AnswerRefused("Nothing was sent: the dialog did not move to that choice.", 409, "not_moved")
  if (input.text) {
    const text = input.text
    if (!there) await deps.type(input.pane, text)
    if (!(await until(deps, input.pane, (d) => boxHolds(d?.typed ?? null, text), 20))) throw new AnswerRefused("Your words are typed in the dialog and were not sent: the screen does not show them whole. Press Send again, or look at the agent's session in the cockpit.", 409, "not_shown")
  }
  await deps.key(input.pane, "Enter")
  return { kind: target.kind, closed: (await until(deps, input.pane, (d) => d === null)) !== undefined }
}

/**
 * The line to type, written again from the choices and held against the text the person read. A reading
 * filed since the page drew would give the same code another meaning, so it refuses too.
 */
export function settleText(input: Pick<AnswerRequest, "reading" | "changes" | "words" | "text">, reading: { file: string; path: string; changes: PlanReading["changes"] } | null): string | null {
  if (input.reading !== (reading?.file ?? null)) throw new AnswerRefused("Nothing was sent: Miette filed another reading since this page showed hers. Read it, then answer.", 409, "changed")
  if (input.text === null) return null
  const text = composeAnswer({ changes: input.changes, words: input.words }, { changes: reading?.changes ?? [], path: reading?.path ?? "" })
  if (text !== input.text) throw new AnswerRefused("Nothing was sent: the answer you read is not the one your choices give now. Read it again.", 409, "changed")
  if (!text) throw new AnswerRefused("Say what to change.", 400, "words")
  if (text.length > ANSWER_MAX) throw new AnswerRefused(`Nothing was sent: the answer has ${text.length.toLocaleString("en-US")} characters, and the dialog takes ${ANSWER_MAX.toLocaleString("en-US")}.`, 400, "too_long")
  return text
}

