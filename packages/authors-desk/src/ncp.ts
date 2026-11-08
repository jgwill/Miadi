/**
 * `@miadi/authors-desk/ncp`: the step from the desk's three acts to an NCP
 * narrative, so the NCP studio can validate it and `@miadi/ncp-wampum-bridge`
 * can carry it onto a belt. The desk core never imports this file, so the desk
 * never learns NCP, and nothing here knows what a belt is (Episode 57,
 * authors-desk-and-wampum-2026-10-16.md).
 *
 * Every word in the narrative is the author's: a beat's `summary` is the title
 * the author gave the revision, or else its first line, and its `storytelling`
 * is the revision's whole text. Nothing is summarised for the author.
 */

import type { MomentStorybeatRef, Narrative, NcpDocument, Storybeat } from "@miadi/ncp-story-studio/schema"
import { ACTS, type ActNumber, type AuthorsDesk } from "./types.js"

/** The NCP schema version the narrative is written for (`@miadi/ncp-story-studio` NCP_SCHEMA_VERSION). */
export const DESK_NCP_SCHEMA_VERSION = "1.1.0"

/**
 * No canonical NCP narrative function says "a scene the author staged", and
 * choosing one would be a claim nobody made. It is carried as the declared
 * extension `storybeat.custom_narrative_function`, as Episode 57's first
 * crossing carried `plot-thread-beat`.
 */
export const DESK_SCENE_FUNCTION = "desk-scene"

export interface DeskNcpOptions {
  storyId?: string
  /** The story's title. Defaults to the stage's title, then "Untitled story". */
  title?: string
  narrativeId?: string
}

/** Where each beat came from on the desk. NCP has no field for it, so it travels beside the document. */
export interface DeskBeatProvenance {
  beatId: string
  cardId: string
  revision: number
  act: ActNumber
  /** The card's citations, as addresses. */
  cites: string[]
}

export interface DeskNcp {
  document: NcpDocument
  /** The one narrative in `document`, ready for `projectNarrative`. */
  narrative: Narrative
  provenance: DeskBeatProvenance[]
}

/** The author's words for a beat's title: the revision's title, else its first non-empty line. */
export function authorSummary(text: string, title?: string): string | undefined {
  const own = title?.trim()
  if (own) return own
  const line = text.split(/\r?\n/).find((l) => l.trim() !== "")
  return line?.trim()
}

/**
 * The desk's staged scenes as one NCP narrative. Scenes keep the order the
 * author gave them, act by act: sequence 1 to n. Each act becomes a moment
 * holding its scenes. Each scene is an `event`-level beat. No perspective,
 * player or storypoint is invented, so the NCP validator's warnings about them
 * stay visible to the author.
 */
export function deskToNcp(desk: AuthorsDesk, options: DeskNcpOptions = {}): DeskNcp {
  const storybeats: Storybeat[] = []
  const provenance: DeskBeatProvenance[] = []
  const moments = ACTS.map(({ act, label }) => {
    const refs: MomentStorybeatRef[] = []
    for (const scene of desk.onstage?.acts[act - 1]?.scenes ?? []) {
      const card = desk.cards.find((c) => c.id === scene.cardId)
      const rev = card?.revisions.find((r) => r.n === scene.revision)
      if (!card || !rev) throw new RangeError(`card ${scene.cardId} has no revision ${scene.revision}; validate the desk first`)
      const sequence = storybeats.length + 1
      const id = `${card.id}-r${rev.n}`
      const beat: Storybeat = {
        id,
        sequence,
        appreciation: "event",
        narrative_function: DESK_SCENE_FUNCTION,
        custom_narrative_function: DESK_SCENE_FUNCTION,
        storytelling: rev.text,
      }
      const summary = authorSummary(rev.text, rev.title)
      if (summary !== undefined) beat.summary = summary
      storybeats.push(beat)
      refs.push({ sequence, storybeat_id: id })
      provenance.push({ beatId: id, cardId: card.id, revision: rev.n, act, cites: (card.cites ?? []).map((c) => c.address) })
    }
    return { id: `act-${act}`, summary: label, storybeats: refs }
  })

  const title = options.title ?? desk.onstage?.title ?? "Untitled story"
  const narrative: Narrative = {
    id: options.narrativeId ?? "desk-acts",
    title,
    subtext: { perspectives: [], players: [], dynamics: [], storypoints: [], storybeats },
    storytelling: { overviews: [], moments },
  }
  const document: NcpDocument = {
    schema_version: DESK_NCP_SCHEMA_VERSION,
    story: { id: options.storyId ?? "authors-desk-story", title, narratives: [narrative] },
  }
  return { document, narrative, provenance }
}
