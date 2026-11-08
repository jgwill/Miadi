// A desk drawn from the sources the rispec reads: Guillaume's desk in Episode
// 552, citing the desk review, the Episode 120 Ceremony trace that held
// observations 17-19, and the Episode 557 compaction checkpoint.
import { addCard, createDesk, decideSuggestion, proposeSuggestion, reviseCard, setCardState, stageCard } from "../dist/index.js"

export const AUTHOR = "Guillaume"
export const REVIEW = "miadi-review:d7dcde0c-8ab2-4cd7-98d6-a2a937ff28fd"
export const TRACE_120 = "miadi-tracing:ceremony/trace/f06fa8abaf8e0c68cf71ffcbd320fa1d"
export const ABSTRACT_557 = "miadi-chronicle:557/compaction/checkpoint-261015-01/human-abstract.md"
export const LEDGER_557 = "miadi-chronicle:557/compaction/checkpoint-261015-01/terminology-ledger.md#story-level"

export const MY_TAKE = "I don't want the robot to write for me.\nWhat I want is the robot repeating me — which is different."
export const SUGGESTED = "What changes when an outside interpretation is held as a question instead of a conclusion?"

export function sampleDesk() {
  let desk = createDesk({ author: AUTHOR, episode: "miadi-chronicle:552" })
  desk = addCard(desk, {
    id: "take-1",
    surface: "my-take",
    at: "2026-10-15T09:00:00-04:00",
    text: MY_TAKE,
    title: "Repeating me",
    cites: [{ address: `${REVIEW}?v=5`, claimStatus: "agent-reported", storyLevel: "verbatim" }],
  })
  desk = proposeSuggestion(desk, {
    id: "sugg-obs-17",
    surface: "question",
    text: SUGGESTED,
    by: "agent:ep120-outside-perspective",
    at: "2026-10-15T09:05:00-04:00",
    sources: [{ address: TRACE_120, claimStatus: "interpreted" }],
    rationale: "Observation 17 separates an execution branch from a plot thread.",
    uncertainty: "The observation is an outside interpretation, not verified architecture.",
  })
  desk = decideSuggestion(desk, "sugg-obs-17", { kind: "accepted", at: "2026-10-15T09:10:00-04:00", newCardId: "question-1" })
  desk = reviseCard(desk, "question-1", { text: "Who decides when research becomes fiction? I do, at this desk.", at: "2026-10-15T09:12:00-04:00" })
  desk = addCard(desk, {
    id: "scene-1",
    surface: "scene",
    at: "2026-10-15T09:20:00-04:00",
    text: "The room where the agents argued is empty now; their chairs still face each other.",
    cites: [
      { address: ABSTRACT_557, storyLevel: "retold" },
      { address: LEDGER_557, storyLevel: "verbatim" },
    ],
  })
  desk = setCardState(desk, "scene-1", "selected")
  desk = stageCard(desk, { cardId: "scene-1", act: 1, at: "2026-10-15T09:30:00-04:00" })
  return desk
}
