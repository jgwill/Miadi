// Pure story edits. Every function returns a new story and never mutates its
// input, so an editor can undo by keeping the previous value.
import type {
  Dynamic,
  Moment,
  Narrative,
  Perspective,
  Player,
  Story,
  Storybeat,
  Storypoint,
} from '../schema/types.js'

function replaceNarrative(story: Story, narrativeId: string, update: (narrative: Narrative) => Narrative): Story {
  let touched = false
  const narratives = story.narratives.map((narrative) => {
    if (narrative.id !== narrativeId) return narrative
    touched = true
    return update(narrative)
  })
  if (!touched) throw new Error(`no narrative with id \`${narrativeId}\` in story \`${story.id}\``)
  return { ...story, narratives }
}

export function setStoryTitle(story: Story, title: string): Story {
  return { ...story, title }
}

export function setStoryMetadata(
  story: Story,
  patch: Partial<Pick<Story, 'title' | 'genre' | 'logline'>>,
): Story {
  return { ...story, ...patch }
}

/**
 * Patch one beat. `id` in the patch is ignored — an id is identity, and changing
 * it here would produce two beats with the same id. Passing `tones: null` clears
 * the tone object; passing a partial `tones` merges into what is there.
 */
export function updateStorybeat(
  story: Story,
  narrativeId: string,
  beatId: string,
  patch: Partial<Omit<Storybeat, 'id' | 'tones'>> & { tones?: Storybeat['tones'] | null },
): Story {
  return replaceNarrative(story, narrativeId, (narrative) => {
    let found = false
    const storybeats = narrative.subtext.storybeats.map((beat) => {
      if (beat.id !== beatId) return beat
      found = true
      const { id: _ignoredId, tones: patchTones, ...rest } = patch as Record<string, unknown> & {
        tones?: Storybeat['tones'] | null
      }
      const next = { ...beat, ...rest, id: beat.id } as Storybeat
      if (patchTones === null) {
        delete (next as { tones?: unknown }).tones
      } else if (patchTones !== undefined) {
        next.tones = { ...beat.tones, ...patchTones } as Storybeat['tones']
      }
      return next
    })
    if (!found) throw new Error(`no storybeat with id \`${beatId}\` in narrative \`${narrativeId}\``)
    return { ...narrative, subtext: { ...narrative.subtext, storybeats } }
  })
}

export function addStorybeat(story: Story, narrativeId: string, beat: Storybeat): Story {
  return replaceNarrative(story, narrativeId, (narrative) => {
    if (narrative.subtext.storybeats.some((existing) => existing.id === beat.id)) {
      throw new Error(`storybeat id \`${beat.id}\` already exists in narrative \`${narrativeId}\``)
    }
    return { ...narrative, subtext: { ...narrative.subtext, storybeats: [...narrative.subtext.storybeats, beat] } }
  })
}

/** Remove a beat and every moment reference to it. Throws when the id is absent. */
export function removeStorybeat(story: Story, narrativeId: string, beatId: string): Story {
  return replaceNarrative(story, narrativeId, (narrative) => {
    if (!narrative.subtext.storybeats.some((beat) => beat.id === beatId)) {
      throw new Error(`no storybeat with id \`${beatId}\` in narrative \`${narrativeId}\``)
    }
    const storybeats = narrative.subtext.storybeats.filter((beat) => beat.id !== beatId)
    const moments = narrative.storytelling.moments.map((moment) =>
      moment.storybeats
        ? { ...moment, storybeats: moment.storybeats.filter((ref) => ref.storybeat_id !== beatId) }
        : moment,
    )
    return {
      ...narrative,
      subtext: { ...narrative.subtext, storybeats },
      storytelling: { ...narrative.storytelling, moments },
    }
  })
}

/**
 * Reorder beats to the given id order and renumber `sequence` from 1, so a
 * drag never leaves holes or duplicate sequences behind.
 */
export function reorderStorybeats(story: Story, narrativeId: string, orderedBeatIds: readonly string[]): Story {
  return replaceNarrative(story, narrativeId, (narrative) => {
    const beats = narrative.subtext.storybeats
    const byId = new Map(beats.map((beat) => [beat.id, beat]))
    const distinct = new Set(orderedBeatIds)
    if (
      orderedBeatIds.length !== beats.length ||
      distinct.size !== orderedBeatIds.length ||
      byId.size !== beats.length
    ) {
      throw new Error(
        `reorder needs every beat id exactly once: got ${orderedBeatIds.length} ids ` +
          `(${distinct.size} distinct) for ${beats.length} beats ` +
          `(${byId.size} distinct ids in the narrative)`,
      )
    }
    const storybeats: Storybeat[] = orderedBeatIds.map((beatId, index) => {
      const beat = byId.get(beatId)
      if (!beat) throw new Error(`no storybeat with id \`${beatId}\` in narrative \`${narrativeId}\``)
      return { ...beat, sequence: index + 1 }
    })
    return { ...narrative, subtext: { ...narrative.subtext, storybeats } }
  })
}

function upsertById<T extends { id: string }>(items: readonly T[], item: T): T[] {
  const index = items.findIndex((candidate) => candidate.id === item.id)
  if (index === -1) return [...items, item]
  const next = [...items]
  next[index] = { ...items[index], ...item } as T
  return next
}

export function upsertPerspective(story: Story, narrativeId: string, perspective: Perspective): Story {
  return replaceNarrative(story, narrativeId, (narrative) => ({
    ...narrative,
    subtext: { ...narrative.subtext, perspectives: upsertById(narrative.subtext.perspectives, perspective) },
  }))
}

export function upsertPlayer(story: Story, narrativeId: string, player: Player): Story {
  return replaceNarrative(story, narrativeId, (narrative) => ({
    ...narrative,
    subtext: { ...narrative.subtext, players: upsertById(narrative.subtext.players, player) },
  }))
}

/**
 * Insert or replace a dynamic. The canonical `dynamic` and `vector` fields are
 * replaced outright rather than merged, so clearing one actually clears it.
 */
export function upsertDynamic(story: Story, narrativeId: string, dynamic: Dynamic): Story {
  return replaceNarrative(story, narrativeId, (narrative) => {
    const dynamics = narrative.subtext.dynamics
    const index = dynamics.findIndex((candidate) => candidate.id === dynamic.id)
    const next =
      index === -1
        ? [...dynamics, dynamic]
        : dynamics.map((candidate, candidateIndex) =>
            candidateIndex === index
              ? { ...candidate, ...dynamic, dynamic: dynamic.dynamic, vector: dynamic.vector }
              : candidate,
          )
    return { ...narrative, subtext: { ...narrative.subtext, dynamics: next } }
  })
}

export function upsertStorypoint(story: Story, narrativeId: string, storypoint: Storypoint): Story {
  return replaceNarrative(story, narrativeId, (narrative) => ({
    ...narrative,
    subtext: { ...narrative.subtext, storypoints: upsertById(narrative.subtext.storypoints, storypoint) },
  }))
}

export function upsertMoment(story: Story, narrativeId: string, moment: Moment): Story {
  return replaceNarrative(story, narrativeId, (narrative) => ({
    ...narrative,
    storytelling: { ...narrative.storytelling, moments: upsertById(narrative.storytelling.moments, moment) },
  }))
}

/** Remove one subtext element. Throws when the id is absent, as the beat edits do. */
export function removeElement(
  story: Story,
  narrativeId: string,
  collection: 'perspectives' | 'players' | 'dynamics' | 'storypoints',
  elementId: string,
): Story {
  return replaceNarrative(story, narrativeId, (narrative) => {
    if (!narrative.subtext[collection].some((element) => element.id === elementId)) {
      throw new Error(`no ${collection} element with id \`${elementId}\` in narrative \`${narrativeId}\``)
    }
    return {
      ...narrative,
      subtext: {
        ...narrative.subtext,
        [collection]: narrative.subtext[collection].filter((element) => element.id !== elementId),
      } as Narrative['subtext'],
    }
  })
}

/**
 * An empty story, ready to be filled in by the editor. Fields the caller did
 * not supply are left out rather than set to `undefined`, so a saved document
 * and the object in memory stay comparable.
 */
export function createEmptyStory(input: {
  id: string
  title: string
  genre?: string
  logline?: string
  narrativeId?: string
  narrativeTitle?: string
  createdAt?: string
}): Story {
  return {
    id: input.id,
    title: input.title,
    ...(input.genre === undefined ? {} : { genre: input.genre }),
    ...(input.logline === undefined ? {} : { logline: input.logline }),
    created_at: input.createdAt ?? new Date().toISOString(),
    narratives: [
      {
        id: input.narrativeId ?? `${input.id}-n1`,
        title: input.narrativeTitle ?? input.title,
        subtext: { perspectives: [], players: [], dynamics: [], storypoints: [], storybeats: [] },
        storytelling: { overviews: [], moments: [] },
      },
    ],
  }
}
