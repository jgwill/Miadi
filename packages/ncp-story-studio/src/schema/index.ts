// `@miadi/ncp-story-studio/schema` — the vocabulary every other module and
// every consumer produces data against.
export * from './generated.js'
export * from './types.js'
export * from './extensions.js'
export * from './validate.js'
export * from './normalize.js'
export * from './constants.js'
export * from './terms.js'
export * from './read.js'

import { NCP_SCHEMA_VERSION } from './constants.js'
import type { Narrative, NcpDocument, Story, StorySummary, Storybeat } from './types.js'

/** Wrap a story as a document at the version this package writes. */
export function toNcpDocument(story: Story, schemaVersion: string = NCP_SCHEMA_VERSION): NcpDocument {
  return { schema_version: schemaVersion, story }
}

/** The narrative a view should open by default. */
export function primaryNarrative(story: Story): Narrative | undefined {
  return story.narratives[0]
}

/** Beats in reading order. Never mutates the input. */
export function orderedBeats(narrative: Narrative): Storybeat[] {
  return [...narrative.subtext.storybeats].sort((a, b) => a.sequence - b.sequence)
}

/** Find a beat by id across every narrative of a story. */
export function findBeat(story: Story, beatId: string): { narrative: Narrative; beat: Storybeat } | undefined {
  for (const narrative of story.narratives) {
    const beat = narrative.subtext.storybeats.find((candidate) => candidate.id === beatId)
    if (beat) return { narrative, beat }
  }
  return undefined
}

/** Metadata for a project list, without shipping the whole document. */
export function summarizeStory(story: Story, lastModified?: string): StorySummary {
  const beatCount = story.narratives.reduce((total, narrative) => total + narrative.subtext.storybeats.length, 0)
  return {
    id: story.id,
    title: story.title,
    genre: story.genre,
    logline: story.logline,
    created_at: story.created_at,
    last_modified: lastModified,
    narrative_count: story.narratives.length,
    beat_count: beatCount,
  }
}

/** How much of the structure a story has filled in, per element, 0..1. */
export interface StoryCompleteness {
  perspectives: number
  players: number
  dynamics: number
  storypoints: number
  storybeats: number
  toned_beats: number
  moments: number
  /** Mean of the element scores, 0..1. */
  overall: number
}

/**
 * Completeness is measured against a documented target for each element, so the
 * number means something a reader can check rather than an opaque score.
 */
export const COMPLETENESS_TARGETS = {
  perspectives: 4,
  players: 2,
  dynamics: 4,
  storypoints: 4,
  storybeats: 4,
  moments: 1,
} as const

export function storyCompleteness(story: Story): StoryCompleteness {
  const counts = {
    perspectives: 0,
    players: 0,
    dynamics: 0,
    storypoints: 0,
    storybeats: 0,
    toned: 0,
    moments: 0,
  }
  for (const narrative of story.narratives) {
    counts.perspectives += narrative.subtext.perspectives.length
    counts.players += narrative.subtext.players.length
    counts.dynamics += narrative.subtext.dynamics.length
    counts.storypoints += narrative.subtext.storypoints.length
    counts.storybeats += narrative.subtext.storybeats.length
    counts.toned += narrative.subtext.storybeats.filter((beat) => beat.tones !== undefined).length
    counts.moments += narrative.storytelling.moments.length
  }
  const ratio = (value: number, target: number): number => Math.min(1, target === 0 ? 0 : value / target)
  const scores = {
    perspectives: ratio(counts.perspectives, COMPLETENESS_TARGETS.perspectives),
    players: ratio(counts.players, COMPLETENESS_TARGETS.players),
    dynamics: ratio(counts.dynamics, COMPLETENESS_TARGETS.dynamics),
    storypoints: ratio(counts.storypoints, COMPLETENESS_TARGETS.storypoints),
    storybeats: ratio(counts.storybeats, COMPLETENESS_TARGETS.storybeats),
    toned_beats: counts.storybeats === 0 ? 0 : counts.toned / counts.storybeats,
    moments: ratio(counts.moments, COMPLETENESS_TARGETS.moments),
  }
  const values = Object.values(scores)
  const overall = values.reduce((total, value) => total + value, 0) / values.length
  return { ...scores, overall }
}
