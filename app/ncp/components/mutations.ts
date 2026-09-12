// Re-export the package's pure story edits for client components, plus the one
// edit the editor needs that the package does not carry yet.
export {
  addStorybeat,
  removeElement,
  removeStorybeat,
  reorderStorybeats,
  setStoryMetadata,
  updateStorybeat,
  upsertMoment,
  upsertPerspective,
  upsertPlayer,
  upsertStorypoint,
} from "@miadi/ncp-story-studio/store"

import type { Dynamic, Story } from "@miadi/ncp-story-studio/schema"

/**
 * Insert or replace a dynamic. Unlike the merge-by-id upserts, the canonical
 * `dynamic` and `vector` fields are replaced outright, so clearing a select to
 * "unset" actually clears it instead of keeping the previous value.
 */
export function upsertDynamicSafe(story: Story, narrativeId: string, dynamic: Dynamic): Story {
  let touched = false
  const narratives = story.narratives.map((narrative) => {
    if (narrative.id !== narrativeId) return narrative
    touched = true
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
  if (!touched) throw new Error(`no narrative with id \`${narrativeId}\` in story \`${story.id}\``)
  return { ...story, narratives }
}
