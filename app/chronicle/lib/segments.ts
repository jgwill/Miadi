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

/** What names it in an address: `chapter-03`; the whole stem when the number names two; null when nothing names it alone. */
export function segmentStem(segment: RoomSegmentView, all: readonly RoomSegmentView[]): string | null {
  if (numbered(segment, all).length === 1) return nameOf(segment)
  return segment.id.startsWith(`${segment.kind}-`) ? segment.id : null
}

/** An episode as an address names it: its number, or its folder when other episodes carry the number. */
export function episodeInAddress(episode: { name: string; number?: number }, catalog: readonly { name: string; number?: number }[]): string {
  const shared = catalog.some((other) => other.number === episode.number && other.name !== episode.name)
  return episode.number === undefined || shared ? episode.name : String(episode.number)
}

/** The Miadi address of a chapter, or of a passage in it: `miadi-chronicle://596/chapter-03#the-film`. */
export function segmentAddress(episode: string, stem: string, heading?: string | null): string {
  return `miadi-chronicle://${episode}/${stem}${heading ? `#${heading}` : ""}`
}

/**
 * The same on the web, from the address the page is read at, so a front that serves
 * Miadi under a prefix keeps it. Nothing else of that address comes along: it can hold
 * a reader's token.
 */
export function segmentWebAddress(here: string, episode: string, stem: string, heading?: string | null): string {
  const url = new URL(here)
  url.pathname = `${url.pathname.replace(/\/chronicle\/.*$/, "")}/chronicle/${encodeURIComponent(episode)}/${stem}`
  url.search = ""
  url.hash = heading ?? ""
  return url.href
}

/** The address bar while a text is read: the page's own episode, then the chapter; what else the link carries stays. */
export function addressWhileReading(here: string, stem: string | null, heading?: string | null): string {
  const url = new URL(here)
  url.pathname = url.pathname.replace(/(\/chronicle\/[^/]+).*$/, `$1${stem ? `/${stem}` : ""}`)
  url.searchParams.delete("segment")
  url.hash = heading ?? ""
  return url.href
}

/**
 * A heading as an address writes it, from its id in the page: `chapter-02-x-script-the-goal`
 * is `the-goal`, and a heading of the narration keeps that word, `narration-the-goal`.
 */
export function headingInAddress(segmentId: string, elementId: string): string | null {
  return elementId.startsWith(`${segmentId}-`) ? elementId.slice(segmentId.length + 1).replace(/^script-/, "") : null
}

/** The ids a fragment can stand for in a chapter, the likeliest first: a heading as an address writes it, or any id of the page. */
export function headingIds(segmentId: string, fragment: string): string[] {
  return [`${segmentId}-script-${fragment}`, `${segmentId}-${fragment}`, fragment]
}

/** The words after `#`, decoded; as written when they hold a broken escape. */
export function fragmentOf(hash: string): string {
  const written = hash.replace(/^#/, "")
  try {
    return decodeURIComponent(written)
  } catch {
    return written
  }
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
