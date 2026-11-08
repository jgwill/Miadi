// POST /api/ncp/desk/<episode>/proposals/revise[?author=<key>]
//      { action: "ask" | "minor", source, group, instruction }
//      { action: "accept" | "decline", source, group, revision }
//
// The author asks for a proposed group to be revised, in their own words typed
// or spoken. The desk's reviser (a model call) rewrites the proposal so it fits
// the story on this desk, reading what the author wrote there: the title, the
// cards' current revisions, the suggestions they accepted.
//
// - "ask": the revision arrives as a separate suggestion, the reviser's words,
//   and waits for the author: accept it or set it aside.
// - "minor": the author accepts in advance. The revision is kept and accepted,
//   and the proposal is accepted with it; its Creative version (when the
//   provider's write door exists) is made from the revised text.
//
// The instruction is the author's, kept in their decision's note. The
// revised words stay the reviser's, in the suggestion record; nothing becomes
// a revision of the author's cards (P3). Ref: jgwill/Miadi#780.
import type Anthropic from "@anthropic-ai/sdk"
import { currentRevision, decideSuggestion, proposeSuggestion, standingDecision, SURFACES, type AuthorsDesk, type Suggestion } from "@miadi/authors-desk"
import { apiKey, liveDisabled } from "@/app/ncp/lib/agent-turn"
import { deskCaller, deskErrorResponse, noStore } from "@/app/ncp/desk/lib/caller"
import { DeskError, landDesk, readDesk, resolveDeskEpisode, updateDesk } from "@/app/ncp/desk/lib/desk-store"
import { proposalsFor, suggestionOfGroup, type ProposalFile, type ProposedGroup } from "@/app/ncp/desk/lib/proposals"
import { createMessage } from "@/lib/llm-gateway"

export const dynamic = "force-dynamic"

type Context = { params: Promise<{ episode: string }> }

const MODEL = process.env.NCP_DESK_REVISER_MODEL ?? "claude-sonnet-5-5"
const CONTEXT_LIMIT = 30_000

/** The suggestions holding the revisions of one group, oldest first. */
function revisionsOf(desk: AuthorsDesk | null, group: ProposedGroup): Suggestion[] {
  return (desk?.suggestions ?? []).filter((s) => s.id.startsWith(`${group.suggestionId}-revision-`))
}

function deskContext(desk: AuthorsDesk | null): string {
  if (!desk) return "The desk is empty so far."
  const lines: string[] = []
  lines.push(`Story title: ${desk.onstage?.title?.trim() || "(none yet)"}`)
  for (const surface of SURFACES) {
    const cards = desk.cards.filter((c) => c.surface === surface.kind && currentRevision(c))
    if (cards.length === 0) continue
    lines.push(`\n${surface.label} cards, in the author's words:`)
    for (const card of cards) {
      const rev = currentRevision(card)!
      lines.push(`- ${rev.title ? `${rev.title}: ` : ""}${rev.text.trim().slice(0, 1200)}`)
    }
  }
  const accepted = desk.suggestions.filter((s) => standingDecision(s)?.kind === "accepted")
  if (accepted.length > 0) {
    lines.push("\nSuggestions the author accepted (not the author's words):")
    for (const s of accepted) lines.push(`- ${s.text.trim().slice(0, 600)}`)
  }
  // The reviser reads at most CONTEXT_LIMIT characters of the desk (review F9); what is left out is said.
  const all = lines.join("\n")
  return all.length <= CONTEXT_LIMIT ? all : `${all.slice(0, CONTEXT_LIMIT)}\n(The rest of the desk, ${all.length - CONTEXT_LIMIT} characters, is left out.)`
}

const LANGUAGE_RULES = {
  instruction: "Write in the language of the author's instruction unless it asks for another.",
  fr: "Write the revision in French, as written in Québec, whatever the language of the proposal or the instruction.",
  en: "Write the revision in English, whatever the language of the proposal or the instruction.",
} as const
type RevisionLanguage = keyof typeof LANGUAGE_RULES

async function revise(input: { episode: string; desk: AuthorsDesk | null; file: ProposalFile; group: ProposedGroup; instruction: string; minor: boolean; previous?: string; language: RevisionLanguage }) {
  const system = [
    "You revise a proposal that arrived at an author's desk, at the author's instruction.",
    "The author is writing a story. The desk below holds what they wrote; use it to make the proposal fit their story.",
    input.minor
      ? "This is a minor revision: keep the proposal's substance and its beats, and change only what the instruction asks."
      : "Apply the instruction fully; the author will read the result and decide.",
    "Never write in the author's voice or claim their words. Invent no event, person or fact that is not in the proposal or the desk.",
    "The proposal's \"Beats, as the Ceremonial record keeps them\" list and its \"Proposed by\" line are its provenance, which the desk keeps beside the revision: leave them out of the revised text.",
    LANGUAGE_RULES[input.language],
    "Return only the revised text: no preface, no notes, no markdown heading.",
  ].join(" ")
  const prompt = [
    "THE DESK",
    deskContext(input.desk),
    "",
    `THE PROPOSAL, "${input.group.name}", proposed by ${input.file.proposedBy}`,
    input.previous ? `(an earlier revision of it, which the author asks to revise again)\n${input.previous}` : input.group.promptText,
    "",
    "THE AUTHOR'S INSTRUCTION",
    input.instruction,
  ].join("\n")
  const { message: response } = await createMessage(
    apiKey(),
    { model: MODEL, max_tokens: 4000, system, messages: [{ role: "user", content: prompt }] },
    { name: "ncp-desk-revise-proposal", tags: ["ncp", "desk"], metadata: { episode: input.episode } },
  )
  const text = response.content
    .filter((block): block is Anthropic.TextBlock => block.type === "text")
    .map((block) => block.text)
    .join("")
    .trim()
  if (!text) throw new DeskError(502, "The reviser answered with nothing. The proposal is as it was.")
  return text
}

export async function POST(request: Request, { params }: Context) {
  try {
    const { episode: ref } = await params
    const caller = await deskCaller(request, new URL(request.url).searchParams.get("author"))
    if (!caller.write) throw new DeskError(403, "Only the desk's author asks for a revision.")
    const episode = resolveDeskEpisode(ref)
    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
    const action = body?.action
    if (action !== "ask" && action !== "minor" && action !== "accept" && action !== "decline") {
      throw new DeskError(400, 'Send { action: "ask" | "minor", source, group, instruction } or { action: "accept" | "decline", source, group, revision }.')
    }
    const file = proposalsFor(episode).find((f) => f.address === body?.source)
    if (!file) throw new DeskError(404, `No proposals file ${String(body?.source)} names this desk's episode.`)
    const group = file.groups.find((g) => g.id === body?.group)
    if (!group) throw new DeskError(404, `${file.address} has no group ${String(body?.group)}.`)
    const current = readDesk(episode, caller.key).desk
    if (!current) throw new DeskError(404, "There is no desk here yet.")
    const author = current.author
    const now = new Date().toISOString()
    const withRecord = (desk: AuthorsDesk) => (desk.suggestions.some((s) => s.id === group.suggestionId) ? desk : proposeSuggestion(desk, suggestionOfGroup(file, group)))
    const acceptGroup = (desk: AuthorsDesk, note: string) => {
      const record = desk.suggestions.find((s) => s.id === group.suggestionId)
      if (record && standingDecision(record)?.kind === "accepted") return desk
      return decideSuggestion(desk, group.suggestionId, { kind: "accepted", at: now, promptName: group.promptName, note })
    }

    if (action === "accept" || action === "decline") {
      const id = String(body?.revision ?? "")
      const revision = revisionsOf(current, group).find((s) => s.id === id)
      if (!revision) throw new DeskError(404, `No revision ${id} of this group is at the desk.`)
      if (standingDecision(revision)) throw new DeskError(409, "That revision is already decided.")
      const stored = updateDesk(episode, caller.key, (desk) => {
        if (action === "decline") return decideSuggestion(desk, id, { kind: "declined", at: now })
        const decided = decideSuggestion(withRecord(desk), id, { kind: "accepted", at: now, promptName: group.promptName })
        return acceptGroup(decided, `Accepted as revised (${id}).`)
      })
      const landing = await landDesk(episode, caller.key, { author, act: `${author} ${action === "accept" ? "accepted" : "set aside"} a revision of "${group.name}"` })
      return noStore({ ...stored, landing, message: action === "accept" ? "The revision is accepted, and the proposal with it." : "Set aside. The revision is kept as declined." })
    }

    const instruction = typeof body?.instruction === "string" ? body.instruction.trim() : ""
    if (!instruction) throw new DeskError(400, "Say or write what the revision should do.")
    if (instruction.length > 4000) throw new DeskError(400, "The instruction is longer than 4000 characters.")
    if (liveDisabled()) throw new DeskError(503, "Model calls are turned off here (NCP_AGENT_DISABLED).")
    if (!apiKey()) throw new DeskError(503, "No model key is configured (NCP_ANTHROPIC_KEY or ANTHROPIC_API_KEY).")
    if (!caller.agentLive && !caller.sharedWriter) throw new DeskError(403, "A revision calls a model: it needs a person holding “Ask the story agents”, or the writer token.")

    const existing = revisionsOf(current, group)
    const previous = existing.filter((s) => standingDecision(s)?.kind !== "declined").at(-1)
    const language: RevisionLanguage = body?.language === "fr" || body?.language === "en" ? body.language : "instruction"
    const text = await revise({ episode: ref, desk: current, file, group, instruction, minor: action === "minor", previous: previous?.text, language })
    // The id comes from the desk as it is when the revision is kept, so a concurrent ask never collides (review F5).
    let id = ""
    const stored = updateDesk(episode, caller.key, (desk) => {
      const highest = Math.max(0, ...revisionsOf(desk, group).map((s) => Number(s.id.split("-revision-")[1]) || 0))
      id = `${group.suggestionId}-revision-${highest + 1}`
      let next = proposeSuggestion(withRecord(desk), {
        id,
        surface: "spark",
        text,
        by: `the desk's reviser (${MODEL}), at ${author}'s word`,
        at: now,
        sources: [{ address: group.address, claimStatus: "proposed" }],
        rationale: `${author} asked: "${instruction}"`,
      })
      if (action === "minor") {
        next = decideSuggestion(next, id, { kind: "accepted", at: now, promptName: group.promptName, note: `Accepted with a minor revision: "${instruction}"` })
        next = acceptGroup(next, `Accepted with a minor revision (${id}).`)
      }
      return next
    })
    const landing = await landDesk(episode, caller.key, {
      author,
      act: action === "minor" ? `${author} accepted "${group.name}" with a minor revision by the desk's reviser` : `${author} asked the desk's reviser for a revision of "${group.name}"`,
    })
    return noStore({
      ...stored,
      landing,
      message: action === "minor" ? "Revised and accepted, with the proposal." : "The revision is at the desk. Accept it, set it aside, or ask again.",
    })
  } catch (error) {
    return deskErrorResponse(error)
  }
}
