// The agent link protocol. An agent writes `[[Beat:b3|the canoe turns]]` and a
// UI turns it into a control that navigates to that element. Parsing it here
// means the studio, a test, and a transcript reader all agree on the syntax.
import type { Story } from '../schema/types.js'

export const LINK_KINDS = ['Beat', 'Player', 'Perspective', 'Point'] as const
export type LinkKind = (typeof LINK_KINDS)[number]

/** The view a link of each kind opens. */
export const LINK_VIEW: Record<LinkKind, StudioView> = {
  Beat: 'storybeats',
  Player: 'players',
  Perspective: 'perspectives',
  Point: 'storypoints',
}

export type StudioView =
  | 'overview'
  | 'storypoints'
  | 'perspectives'
  | 'players'
  | 'dynamics'
  | 'storybeats'
  | 'graph'

/**
 * A link never spans a line: excluding newlines keeps an unclosed opener from
 * swallowing the next valid link, and keeps the scan linear.
 *
 * Not global on purpose — `LINK_PATTERN.test(x)` on a global regex alternates
 * true/false because it carries `lastIndex`. `parseAgentMessage` builds its own
 * global copy.
 */
export const LINK_PATTERN = /\[\[(Beat|Player|Perspective|Point):([^|\]\n]+)\|([^\]\n]+)\]\]/

export interface TextSegment {
  type: 'text'
  text: string
}

export interface LinkSegment {
  type: 'link'
  kind: LinkKind
  id: string
  label: string
  view: StudioView
  raw: string
}

export type MessageSegment = TextSegment | LinkSegment

/** Split an agent message into plain text and element links, in order. */
export function parseAgentMessage(message: string): MessageSegment[] {
  const segments: MessageSegment[] = []
  let cursor = 0
  const pattern = new RegExp(LINK_PATTERN.source, 'g')
  let match: RegExpExecArray | null = pattern.exec(message)
  while (match !== null) {
    if (match.index > cursor) {
      segments.push({ type: 'text', text: message.slice(cursor, match.index) })
    }
    const kind = match[1] as LinkKind
    segments.push({
      type: 'link',
      kind,
      id: (match[2] ?? '').trim(),
      label: (match[3] ?? '').trim(),
      view: LINK_VIEW[kind],
      raw: match[0],
    })
    cursor = match.index + match[0].length
    match = pattern.exec(message)
  }
  if (cursor < message.length) segments.push({ type: 'text', text: message.slice(cursor) })
  return segments
}

/** Write a link in the syntax the parser accepts. */
export function formatLink(kind: LinkKind, id: string, label: string): string {
  return `[[${kind}:${id}|${label}]]`
}

/** Message text with every link replaced by its label. */
export function stripLinks(message: string): string {
  return parseAgentMessage(message)
    .map((segment) => (segment.type === 'text' ? segment.text : segment.label))
    .join('')
}

export interface LinkCheck {
  link: LinkSegment
  resolved: boolean
}

/** Check every link in a message against a story, so a dangling id is visible. */
export function checkLinks(message: string, story: Story): LinkCheck[] {
  const ids = {
    Beat: new Set<string>(),
    Player: new Set<string>(),
    Perspective: new Set<string>(),
    Point: new Set<string>(),
  }
  for (const narrative of story.narratives) {
    for (const beat of narrative.subtext.storybeats) ids.Beat.add(beat.id)
    for (const player of narrative.subtext.players) ids.Player.add(player.id)
    for (const perspective of narrative.subtext.perspectives) ids.Perspective.add(perspective.id)
    for (const storypoint of narrative.subtext.storypoints) ids.Point.add(storypoint.id)
  }
  return parseAgentMessage(message)
    .filter((segment): segment is LinkSegment => segment.type === 'link')
    .map((link) => ({ link, resolved: ids[link.kind].has(link.id) }))
}
