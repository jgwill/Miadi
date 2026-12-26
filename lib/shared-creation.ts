/**
 * A ceremony as a shared creation: the text a person meets once, and who has accepted it there
 * (jgwill/Miadi#1440, `rispecs/shared-creation/SPEC.md`).
 *
 * The text is a file of this repository, one per version, and never changes once a person may have met it: a changed
 * word is a new version. Its checksum is of the words a person reads, so an acceptance says exactly what was read.
 *
 * An acceptance is a line of `agreements.jsonl` beside the identity records of this host. Only the companion's page
 * writes it (jgwill/miadi-orchestration-kit, `phone-capture/shared-creation.mjs`): it is the one place that knows a
 * person by their network login. This application reads. It has no door that writes one, because its sign-in is a
 * token in a cookie, and a token is not a person's touch.
 *
 * Server-only.
 */

import { createHash } from "node:crypto"
import { existsSync, readFileSync } from "node:fs"
import path from "node:path"
import first from "@/docs/agreements/shared-creation/1.json" with { type: "json" }
import { identityDir } from "@/lib/identity"

export type Lang = "en" | "fr"

export interface AgreementText {
  id: "shared-creation"
  version: number
  date: string
  license: string
  title: Record<Lang, string>
  points: Record<Lang, string[]>
  button: Record<Lang, string>
  /** Of the words, in both languages: `sha256` of the JSON of id, version, license, points and button. */
  sha256: string
}

type Written = Omit<AgreementText, "sha256">

export function checksumOf({ id, version, license, points, button }: Written): string {
  const words = { id, version, license, points: { en: points.en, fr: points.fr }, button: { en: button.en, fr: button.fr } }
  return createHash("sha256").update(JSON.stringify(words)).digest("hex")
}

/** Every version, the first one first. A new version is a new file, added here. */
export const AGREEMENT_TEXTS: readonly AgreementText[] = [first as Written].map((text) => ({ ...text, sha256: checksumOf(text) }))

/** The version a person meets now. */
export const AGREEMENT_TEXT: AgreementText = AGREEMENT_TEXTS[AGREEMENT_TEXTS.length - 1]

export const AGREEMENTS_FILE = "agreements.jsonl"
export const ACCEPTANCE_SCHEMA = "miadi.agreement-acceptance.v1"

/** One touch, as the companion's page writes it. `login` and `by` stay on this host: no answer carries them. */
export interface AgreementAct {
  schema: typeof ACCEPTANCE_SCHEMA
  id: string
  at: string
  act: "accept" | "stop"
  ceremony: string
  person: { id: string; name: string }
  login: string
  text: { id: string; version: number; sha256: string; lang?: Lang }
  by?: Record<string, string>
}

const word = (value: unknown): value is string => typeof value === "string" && value.trim() !== ""

function actOf(line: string): AgreementAct | null {
  let one: Partial<AgreementAct> | null = null
  try {
    one = JSON.parse(line) as Partial<AgreementAct> | null
  } catch {
    return null
  }
  if (!one || one.schema !== ACCEPTANCE_SCHEMA || (one.act !== "accept" && one.act !== "stop")) return null
  if (!word(one.at) || Number.isNaN(Date.parse(one.at)) || !word(one.ceremony) || !word(one.person?.id) || !word(one.login)) return null
  if (one.text?.id !== AGREEMENT_TEXT.id || typeof one.text.version !== "number" || !word(one.text.sha256)) return null
  return one as AgreementAct
}

/** What was accepted and stopped in one ceremony, the oldest first. A file that cannot be read is an error, not "nobody". */
export function agreementActs(ceremony: string, dir: string = identityDir()): AgreementAct[] {
  const file = path.join(/*turbopackIgnore: true*/ dir, AGREEMENTS_FILE)
  if (!existsSync(/*turbopackIgnore: true*/ file)) return []
  return readFileSync(/*turbopackIgnore: true*/ file, "utf8")
    .split("\n")
    .flatMap((line) => (line.trim() ? [actOf(line)] : []))
    .filter((act): act is AgreementAct => act !== null && act.ceremony === ceremony)
    .sort((a, b) => Date.parse(a.at) - Date.parse(b.at))
}

export interface Accepted {
  at: string
  version: number
  sha256: string
  /** False when a newer version of the text waits for them. The one they accepted holds meanwhile. */
  current: boolean
}

export interface AgreementPerson {
  person: string
  name: string
  /** They sit there now: they take part in the ceremony or have a seat in its circle. */
  seat: boolean
  /** They accepted and did not stop. */
  holds: boolean
  /** The last text they accepted, kept after a stop. */
  accepted: Accepted | null
  /** From when nothing new of theirs enters. What was given before stays shared (point 6). */
  stopped_at: string | null
  /** What they accepted earlier, the oldest first. */
  before: Accepted[]
}

/** Where one person stands, read from their own acts. */
export function standingOf(acts: readonly AgreementAct[]): Omit<AgreementPerson, "person" | "name" | "seat"> {
  const accepted: Accepted[] = []
  let stopped: string | null = null
  for (const act of acts) {
    if (act.act === "stop") {
      if (accepted.length) stopped = act.at
      continue
    }
    stopped = null
    accepted.push({ at: act.at, version: act.text.version, sha256: act.text.sha256, current: act.text.version === AGREEMENT_TEXT.version && act.text.sha256 === AGREEMENT_TEXT.sha256 })
  }
  const last = accepted.at(-1) ?? null
  return { holds: last !== null && stopped === null, accepted: last, stopped_at: stopped, before: accepted.slice(0, -1) }
}

export interface AgreementAnswer {
  ceremony: string
  /** At least one person's acceptance holds. */
  shared_creation: boolean
  text: AgreementText
  /** The versions somebody accepted here that are not the one above, so what they read stays readable. */
  earlier_texts: AgreementText[]
  /** The people seated there, and whoever accepted and has left since. No agent: point 2 covers the companions. */
  people: AgreementPerson[]
}

/** The answer of one ceremony: `seated` are its people as the wheel names them now. */
export function agreementOf(ceremony: string, seated: readonly { id: string; name: string }[], acts: readonly AgreementAct[] = agreementActs(ceremony)): AgreementAnswer {
  const people = new Map(seated.map(({ id, name }) => [id, { name, seat: true }]))
  for (const { person } of acts) if (!people.has(person.id)) people.set(person.id, { name: person.name, seat: false })
  const standing = [...people].map(([id, { name, seat }]): AgreementPerson => ({ person: id, name, seat, ...standingOf(acts.filter((act) => act.person.id === id)) }))
  const read = new Set(standing.flatMap((one) => [one.accepted, ...one.before]).flatMap((one) => (one && !one.current ? [one.sha256] : [])))
  return {
    ceremony,
    shared_creation: standing.some((one) => one.holds),
    text: AGREEMENT_TEXT,
    earlier_texts: AGREEMENT_TEXTS.filter((text) => read.has(text.sha256)),
    people: standing.sort((a, b) => Number(b.holds) - Number(a.holds) || a.name.localeCompare(b.name)),
  }
}
