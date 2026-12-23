/**
 * How the room names and opens a chapter, an interlude or a part (jgwill/Miadi#1347).
 *
 * The grammar and the record are `@miadi/episodic-memory-schema`'s, the address
 * `miadi-chronicle:<episode>/chapter-NN` is the DSL's (SPEC §15). This file holds
 * what the page does with them. It runs in the browser, so it imports only types;
 * reading a `?segment=` link is the server's (`segmentFocus.ts`).
 */

import type { RoomSegmentView } from "./episodeRoom"

const nameOf = (segment: RoomSegmentView) => `${segment.kind}-${String(segment.order).padStart(2, "0")}`
const numbered = (segment: RoomSegmentView, all: readonly RoomSegmentView[]) =>
  all.filter((other) => other.kind === segment.kind && other.order === segment.order)

/** The full name, `Chapter 3 · ASGO, from code to package`. A part's label already says its title. */
export function segmentName(segment: RoomSegmentView): string {
  return segment.title && segment.kind !== "part" ? `${segment.label} · ${segment.title}` : segment.label
}

/** A tab's words: the label, and the title too when two segments carry one number (Episode 587 has two chapters 8). */
export function segmentTab(segment: RoomSegmentView, all: readonly RoomSegmentView[]): string {
  return numbered(segment, all).length > 1 ? segmentName(segment) : segment.label
}

/** `miadi-chronicle://596/chapter-03`; the whole stem when the number names two; null when nothing names it alone. */
export function segmentAddress(episode: { name: string; number?: number }, segment: RoomSegmentView, all: readonly RoomSegmentView[]): string | null {
  const alone = numbered(segment, all).length === 1
  if (!alone && !segment.id.startsWith(`${segment.kind}-`)) return null
  return `miadi-chronicle://${episode.number ?? episode.name}/${alone ? nameOf(segment) : segment.id}`
}

/** Where what a chapter relates to opens; null for words that name no place. */
export function relationHref(reference: string): string | null {
  const walk = /^miadi-screenwalk:(?:\/\/)?([0-9]{6,10}(?:-[0-9a-z]+)*)$/i.exec(reference)
  if (walk) return `/screenwalks/${walk[1]}`
  const issue = /^([\w.-]+)\/([\w.-]+)#(\d+)$/.exec(reference)
  if (issue) return `https://github.com/${issue[1]}/${issue[2]}/issues/${issue[3]}`
  if (/^https?:\/\//i.test(reference)) return reference
  return /^(?:miadi-[a-z]+:|rise:\/\/)/i.test(reference) ? `/api/chronicle/open?uri=${encodeURIComponent(reference)}` : null
}

const NAMES_A_SESSION = /^miadi-tmux:/i
/** What a visitor reads where a record names a session. */
export const A_SESSION = "an agent's session"

const plain = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim()

/** Whether a chapter's text opens with these words already, as one born with `mkchapter` does. */
export function alreadySays(text: string | undefined, words: string): boolean {
  return plain((text ?? "").slice(0, words.length + 400)).includes(plain(words))
}

/** A segment as a visitor meets it: a session's address names an operator's terminal, so it stays with people who may write. */
export function segmentForVisitor(segment: RoomSegmentView): RoomSegmentView {
  if (!segment.record) return segment
  const { opened_by, relates_to, ...rest } = segment.record
  const relations = relates_to?.filter((relation) => !NAMES_A_SESSION.test(relation.ref))
  return {
    ...segment,
    record: {
      ...rest,
      ...(opened_by ? { opened_by: NAMES_A_SESSION.test(opened_by) ? A_SESSION : opened_by } : {}),
      ...(relations?.length ? { relates_to: relations } : {}),
    },
  }
}
