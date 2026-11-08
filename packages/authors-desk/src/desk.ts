/**
 * The desk's paths as pure functions. Each returns a new desk and leaves its
 * input as it was. None of them writes a revision from anything but the
 * author's own text, and none assigns a card to an act on its own.
 */

import { parseCitationAddress } from "./address.js"
import {
  ACTS,
  SUGGESTION_SURFACES,
  type ActNumber,
  type AuthorsDesk,
  type Card,
  type CardState,
  type CardSurface,
  type Citation,
  type DecisionKind,
  type Revision,
  type Suggestion,
  type SurfaceKind,
  SURFACES,
} from "./types.js"

export type DeskErrorCode =
  | "unknown_card"
  | "unknown_suggestion"
  | "duplicate_id"
  | "not_selected"
  | "nothing_to_stage"
  | "already_staged"
  | "invalid_suggestion"
  | "invalid_address"
  | "private_trace"
  | "invalid_move"

export class DeskError extends Error {
  constructor(
    public readonly code: DeskErrorCode,
    message: string,
  ) {
    super(message)
    this.name = "DeskError"
  }
}

const copy = <T>(value: T): T => structuredClone(value)

function cardIn(desk: AuthorsDesk, cardId: string): Card {
  const card = desk.cards.find((c) => c.id === cardId)
  if (!card) throw new DeskError("unknown_card", `no card ${cardId}`)
  return card
}

export function createDesk(input: { author: string; episode?: string }): AuthorsDesk {
  const desk: AuthorsDesk = { format: "miadi-authors-desk", version: 1, author: input.author, cards: [], suggestions: [] }
  if (input.episode !== undefined) desk.episode = input.episode
  return desk
}

/** A new card. With `text`, the author's first revision. */
export function addCard(
  desk: AuthorsDesk,
  input: { id: string; surface: CardSurface; at: string; text?: string; title?: string; state?: CardState; cites?: Citation[]; tags?: string[] },
): AuthorsDesk {
  if (desk.cards.some((c) => c.id === input.id)) throw new DeskError("duplicate_id", `card id ${input.id} is used`)
  const next = copy(desk)
  const card: Card = { id: input.id, surface: input.surface, state: input.state ?? "scratch", revisions: [], createdAt: input.at }
  if (input.text !== undefined) {
    const rev: Revision = { n: 1, text: input.text, at: input.at }
    if (input.title !== undefined) rev.title = input.title
    card.revisions.push(rev)
  }
  if (input.cites) card.cites = copy(input.cites)
  if (input.tags) card.tags = [...input.tags]
  next.cards.push(card)
  return next
}

/** The author saves their words again: a new revision. Earlier revisions stay as they were. */
export function reviseCard(desk: AuthorsDesk, cardId: string, input: { text: string; at: string; title?: string }): AuthorsDesk {
  const next = copy(desk)
  const card = cardIn(next, cardId)
  const rev: Revision = { n: card.revisions.length + 1, text: input.text, at: input.at }
  if (input.title !== undefined) rev.title = input.title
  card.revisions.push(rev)
  return next
}

/** Cite Backstage material on a card, by address. The address must be one the chronicle opens; it is kept in its canonical spelling. */
export function cite(desk: AuthorsDesk, cardId: string, citation: Citation): AuthorsDesk {
  const parsed = parseCitationAddress(citation.address)
  if (!parsed) throw new DeskError("invalid_address", `${citation.address} is not an address the chronicle opens`)
  const next = copy(desk)
  const card = cardIn(next, cardId)
  const cites = card.cites ?? []
  if (!cites.some((c) => c.address === parsed.canonical)) card.cites = [...cites, { ...copy(citation), address: parsed.canonical }]
  return next
}

/** Remove a citation from a card. Citations point at research; removing one changes no text. */
export function uncite(desk: AuthorsDesk, cardId: string, address: string): AuthorsDesk {
  const next = copy(desk)
  const card = cardIn(next, cardId)
  card.cites = (card.cites ?? []).filter((c) => c.address !== address)
  return next
}

/**
 * Move a card to another writing surface. The move is appended to the card's
 * history; its revisions, citations and state stay as they are.
 */
export function moveCard(desk: AuthorsDesk, cardId: string, input: { to: SurfaceKind; at: string }): AuthorsDesk {
  if (!SURFACES.some((s) => s.kind === input.to)) throw new DeskError("invalid_move", `${input.to} is not one of the six writing surfaces`)
  const next = copy(desk)
  const card = cardIn(next, cardId)
  if (card.surface === input.to) throw new DeskError("invalid_move", `card ${cardId} is already on ${input.to}`)
  card.moves = [...(card.moves ?? []), { from: card.surface, to: input.to, at: input.at }]
  card.surface = input.to
  return next
}

/** Record that the author said one revision of a card in a ceremony. The entry itself lives on the wheel. */
export function recordSaid(desk: AuthorsDesk, cardId: string, input: { ceremony: string; entry: string; revision: number; at: string }): AuthorsDesk {
  const next = copy(desk)
  const card = cardIn(next, cardId)
  if (!card.revisions.some((r) => r.n === input.revision)) throw new DeskError("unknown_card", `card ${cardId} has no revision ${input.revision}`)
  card.said = [...(card.said ?? []), { ceremony: input.ceremony, entry: input.entry, revision: input.revision, at: input.at }]
  return next
}

export function setCardState(desk: AuthorsDesk, cardId: string, state: CardState): AuthorsDesk {
  const next = copy(desk)
  cardIn(next, cardId).state = state
  return next
}

/** The author saves the frame of the work again: a new revision. Earlier revisions stay as they were. */
export function reviseFrame(desk: AuthorsDesk, input: { text: string; at: string; title?: string }): AuthorsDesk {
  const next = copy(desk)
  next.frame ??= { revisions: [] }
  const rev: Revision = { n: next.frame.revisions.length + 1, text: input.text, at: input.at }
  if (input.title !== undefined) rev.title = input.title
  next.frame.revisions.push(rev)
  return next
}

/** The author switches the agents' turn after each save on or off. Off is the default. */
export function setTurn(desk: AuthorsDesk, input: { on: boolean; at: string }): AuthorsDesk {
  const next = copy(desk)
  next.turn = { on: input.on, at: input.at }
  return next
}

/** The frame's latest revision, or undefined while the author has not written one. */
export function currentFrame(desk: AuthorsDesk): Revision | undefined {
  return desk.frame?.revisions[desk.frame.revisions.length - 1]
}

/** The card's latest revision, or undefined when the author has not written on it yet. */
export function currentRevision(card: Card): Revision | undefined {
  return card.revisions[card.revisions.length - 1]
}

/** "Echo my words": the author's exact text, unaltered. Revision `n`, or the latest. */
export function echo(desk: AuthorsDesk, cardId: string, n?: number): string {
  const card = cardIn(desk, cardId)
  const rev = n === undefined ? currentRevision(card) : card.revisions.find((r) => r.n === n)
  if (!rev) throw new DeskError("unknown_card", n === undefined ? `card ${cardId} has no revision yet` : `card ${cardId} has no revision ${n}`)
  return rev.text
}

/** An agent proposes a question or a spark, with its sources. It waits for the author. */
export function proposeSuggestion(desk: AuthorsDesk, suggestion: Omit<Suggestion, "decisions">): AuthorsDesk {
  if (desk.suggestions.some((s) => s.id === suggestion.id)) throw new DeskError("duplicate_id", `suggestion id ${suggestion.id} is used`)
  if ("decisions" in suggestion) throw new DeskError("invalid_suggestion", "a suggestion arrives undecided; only the author decides")
  if (!(SUGGESTION_SURFACES as readonly string[]).includes(suggestion.surface)) {
    throw new DeskError("invalid_suggestion", "an agent proposes a question or a spark")
  }
  if (!suggestion.sources?.length) throw new DeskError("invalid_suggestion", "a suggestion names at least one source")
  if (suggestion.move) {
    const card = cardIn(desk, suggestion.move.cardId)
    if (!SURFACES.some((s) => s.kind === suggestion.move!.to)) throw new DeskError("invalid_move", `${suggestion.move.to} is not one of the six writing surfaces`)
    if (card.surface === suggestion.move.to) throw new DeskError("invalid_move", `card ${card.id} is already on ${suggestion.move.to}`)
  }
  for (const source of suggestion.sources) {
    if (!parseCitationAddress(source.address)) throw new DeskError("invalid_address", `${source.address} is not an address the chronicle opens`)
  }
  const next = copy(desk)
  next.suggestions.push(copy({ ...suggestion }))
  return next
}

/**
 * The author decides: accept, decline, or leave unresolved. Accepting puts the
 * suggestion beside a card as a prompt (an existing card, or a new empty card
 * on the suggestion's surface). It never writes the suggestion's text into a
 * revision; the author writes their own words with `reviseCard`.
 */
export function decideSuggestion(
  desk: AuthorsDesk,
  suggestionId: string,
  input: { kind: DecisionKind; at: string; note?: string; cardId?: string; newCardId?: string; promptName?: string; prompt?: string },
): AuthorsDesk {
  const next = copy(desk)
  const suggestion = next.suggestions.find((s) => s.id === suggestionId)
  if (!suggestion) throw new DeskError("unknown_suggestion", `no suggestion ${suggestionId}`)
  const decision: NonNullable<Suggestion["decisions"]>[number] = { kind: input.kind, by: next.author, at: input.at }
  if (input.note !== undefined) decision.note = input.note
  if (input.kind === "withdrawn") {
    // Taking back keeps the acceptance in the record and names what it had made.
    const standing = standingDecision(suggestion)
    if (standing?.kind !== "accepted") throw new DeskError("invalid_suggestion", "only an acceptance can be taken back")
    if (standing.promptName !== undefined) decision.promptName = standing.promptName
    const prompt = input.prompt ?? standing.prompt
    if (prompt !== undefined) decision.prompt = prompt
    if (standing.cardId !== undefined) decision.cardId = standing.cardId
  } else if (input.kind === "accepted" && input.promptName !== undefined && input.cardId === undefined) {
    // An acceptance that makes a Creative prompt version, with no card of its own.
    decision.promptName = input.promptName
    if (input.prompt !== undefined) decision.prompt = input.prompt
  } else if (input.kind === "accepted" && suggestion.move) {
    // Accepting a proposed move moves the card, as the author's own move would.
    const card = cardIn(next, suggestion.move.cardId)
    if (card.surface !== suggestion.move.to) {
      card.moves = [...(card.moves ?? []), { from: card.surface, to: suggestion.move.to, at: input.at }]
      card.surface = suggestion.move.to
    }
    decision.cardId = card.id
  } else if (input.kind === "accepted") {
    let card: Card
    if (input.cardId !== undefined) {
      card = cardIn(next, input.cardId)
    } else {
      const id = input.newCardId ?? `card-from-${suggestion.id}`
      if (next.cards.some((c) => c.id === id)) throw new DeskError("duplicate_id", `card id ${id} is used`)
      card = { id, surface: suggestion.surface, state: "scratch", revisions: [], cites: copy(suggestion.sources), createdAt: input.at }
      next.cards.push(card)
    }
    card.promptedBy = [...new Set([...(card.promptedBy ?? []), suggestion.id])]
    decision.cardId = card.id
  }
  suggestion.decisions = [...(suggestion.decisions ?? []), decision]
  return next
}

/** The decision that stands on a suggestion: its last, or undefined while it is pending. */
export function standingDecision(suggestion: Suggestion): NonNullable<Suggestion["decisions"]>[number] | undefined {
  return suggestion.decisions?.[suggestion.decisions.length - 1]
}

function emptyOnstage(): NonNullable<AuthorsDesk["onstage"]> {
  return { acts: ACTS.map(({ act }) => ({ act, scenes: [] })) }
}

/**
 * The author approves one revision of a selected card for an act. The act is
 * always the author's choice; there is no default. The latest revision is
 * pinned unless `revision` names another.
 */
export function stageCard(desk: AuthorsDesk, input: { cardId: string; act: ActNumber; at: string; revision?: number }): AuthorsDesk {
  const next = copy(desk)
  const card = cardIn(next, input.cardId)
  if (card.state !== "selected") throw new DeskError("not_selected", `card ${card.id} is ${card.state}; only selected cards go onstage`)
  const rev = input.revision === undefined ? currentRevision(card) : card.revisions.find((r) => r.n === input.revision)
  if (!rev) throw new DeskError("nothing_to_stage", `card ${card.id} has no author text to stage`)
  next.onstage ??= emptyOnstage()
  if (next.onstage.acts.some((a) => a.scenes.some((s) => s.cardId === card.id))) throw new DeskError("already_staged", `card ${card.id} is already onstage`)
  next.onstage.acts[input.act - 1]!.scenes.push({ cardId: card.id, revision: rev.n, approvedAt: input.at })
  return next
}

/** Move a staged card to an act and position (end of the act when `index` is omitted). */
export function moveStagedCard(desk: AuthorsDesk, input: { cardId: string; act: ActNumber; index?: number }): AuthorsDesk {
  const next = copy(desk)
  const acts = next.onstage?.acts ?? []
  const from = acts.find((a) => a.scenes.some((s) => s.cardId === input.cardId))
  if (!from) throw new DeskError("unknown_card", `card ${input.cardId} is not onstage`)
  const scene = from.scenes.find((s) => s.cardId === input.cardId)!
  from.scenes = from.scenes.filter((s) => s.cardId !== input.cardId)
  const to = acts[input.act - 1]!
  to.scenes.splice(input.index ?? to.scenes.length, 0, scene)
  return next
}

export function unstageCard(desk: AuthorsDesk, cardId: string): AuthorsDesk {
  const next = copy(desk)
  for (const act of next.onstage?.acts ?? []) act.scenes = act.scenes.filter((s) => s.cardId !== cardId)
  return next
}

/** The author opens the doorway to one Backstage address. Ceremony traces and prompts stay backstage. */
export function addToDoorway(desk: AuthorsDesk, input: { address: string; at: string; note?: string }): AuthorsDesk {
  const parsed = parseCitationAddress(input.address)
  if (!parsed) throw new DeskError("invalid_address", `${input.address} is not an address the chronicle opens`)
  if (parsed.kind === "tracing" && parsed.tracingDomain === "ceremony") throw new DeskError("private_trace", "a Ceremony trace or prompt is private research")
  const next = copy(desk)
  next.onstage ??= emptyOnstage()
  const item: NonNullable<NonNullable<AuthorsDesk["onstage"]>["doorway"]>[number] = { address: parsed.canonical, approvedAt: input.at }
  if (input.note !== undefined) item.note = input.note
  next.onstage.doorway = [...(next.onstage.doorway ?? []), item]
  return next
}

export function removeFromDoorway(desk: AuthorsDesk, address: string): AuthorsDesk {
  const next = copy(desk)
  if (next.onstage?.doorway) next.onstage.doorway = next.onstage.doorway.filter((item) => item.address !== address)
  return next
}

/** The story's title, the author's own. An empty title removes it. */
export function setStoryTitle(desk: AuthorsDesk, title: string): AuthorsDesk {
  const next = copy(desk)
  next.onstage ??= emptyOnstage()
  if (title.trim()) next.onstage.title = title
  else delete next.onstage.title
  return next
}

export interface ManuscriptScene {
  cardId: string
  revision: number
  title?: string
  text: string
}

/** What an audience reads: the staged revisions in act order, the author's words only. */
export function manuscript(desk: AuthorsDesk): { act: ActNumber; label: string; scenes: ManuscriptScene[] }[] {
  const acts = desk.onstage?.acts ?? emptyOnstage().acts
  return ACTS.map(({ act, label }) => ({
    act,
    label,
    scenes: (acts[act - 1]?.scenes ?? []).map((s) => {
      const rev = cardIn(desk, s.cardId).revisions.find((r) => r.n === s.revision)
      if (!rev) throw new DeskError("nothing_to_stage", `card ${s.cardId} has no revision ${s.revision}`)
      const scene: ManuscriptScene = { cardId: s.cardId, revision: rev.n, text: rev.text }
      if (rev.title !== undefined) scene.title = rev.title
      return scene
    }),
  }))
}
