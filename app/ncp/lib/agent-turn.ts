// One agent turn, shared by the two doors into it: the studio's server action
// (credential in a cookie) and `/api/ncp/agent` (bearer token). Each door decides
// whether a live call is allowed; everything after that decision is here, so the
// two cannot drift into answering differently.
import Anthropic from "@anthropic-ai/sdk"
import {
  DEFAULT_PERSONA_ORDER,
  PERSONAS,
  buildLatticeContext,
  buildSystemInstruction,
  readPersonas,
  runAgentTurn,
  type AgentModel,
  type AgentTurn,
  type LinkCheck,
  type MessageSegment,
  type Persona,
  type PersonaId,
} from "@miadi/ncp-story-studio/agents"
import type { StoryProject } from "@miadi/ncp-story-studio/store"

export const MODEL_ID = process.env.NCP_AGENT_MODEL ?? "claude-haiku-5-5"

/**
 * Appended to the studio's rules: a chat answer is read in a side panel, so it
 * stays short, and the roster is who may answer, not who must.
 */
export const SHORT_ANSWER_RULES = [
  "- Choose who answers from the focus of each voice: one voice when one fits, several when the question spans their focuses, all of them only when it asks for every angle. Most questions need one.",
  "- Each voice gets 2 or 3 sentences, at most 60 words.",
  "- Start each voice with its glyph and name in bold, nothing else (no role). No other headings, no bullet lists.",
  "- Do not restate the question or the lattice. If the lattice lacks something, say so once in one clause, not once per voice.",
].join("\n")

export function apiKey(): string | undefined {
  return process.env.NCP_ANTHROPIC_KEY ?? process.env.ANTHROPIC_API_KEY
}

/**
 * The studio answers for real unless someone turns that off. `NCP_AGENT_DISABLED`
 * is the switch; a missing key is the other reason a turn stays a dry run — a
 * host with no key gets the prompt, not a broken chat.
 */
export function liveDisabled(): boolean {
  const value = (process.env.NCP_AGENT_DISABLED ?? "").trim().toLowerCase()
  return value === "1" || value === "true" || value === "yes"
}

export interface RosterCard {
  id: string
  glyph: string
  display: string
  color: string
}

export interface AgentAnswer {
  text: string
  segments?: MessageSegment[]
  unresolved: string[]
  provenance: { model_id: string; context_mode: string; context_characters: number }
  live: boolean
  reason?: string
  /** Who could speak in this turn. */
  roster: RosterCard[]
}

class AnthropicAgentModel implements AgentModel {
  readonly id = MODEL_ID
  private readonly client = new Anthropic({ apiKey: apiKey() })

  async generate(input: { system: string; history: { role: "user" | "model"; text: string }[]; prompt: string }) {
    const response = await this.client.messages.create({
      model: MODEL_ID,
      max_tokens: 16000,
      system: input.system,
      messages: [
        ...input.history.map((turn) => ({
          role: turn.role === "model" ? ("assistant" as const) : ("user" as const),
          content: turn.text,
        })),
        { role: "user" as const, content: input.prompt },
      ],
    })
    return response.content
      .filter((block): block is Anthropic.TextBlock => block.type === "text")
      .map((block) => block.text)
      .join("\n")
  }
}

/** The reading positions a project brings with it, beyond the three built in. */
export function guestsOf(project: StoryProject): Persona[] {
  return readPersonas((project.meta as Record<string, unknown> | undefined)?.["personas"])
}

function rosterCards(ids: PersonaId[], guests: Persona[]): RosterCard[] {
  return ids
    .map((id) => (PERSONAS as Record<string, Persona | undefined>)[id] ?? guests.find((guest) => guest.id === id))
    .filter((persona): persona is Persona => persona !== undefined)
    .map(({ id, glyph, display, color }) => ({ id, glyph, display, color }))
}

export interface TurnInput {
  project: StoryProject
  message: string
  history?: AgentTurn[]
  personas?: PersonaId[]
  /** False when the caller asked for a dry run. */
  wantsLive: boolean
  /** Why a live call is not allowed, when it is not. */
  blocked?: string
}

export async function takeTurn(input: TurnInput): Promise<AgentAnswer> {
  const guests = guestsOf(input.project)
  const known = new Set([...Object.keys(PERSONAS), ...guests.map((guest) => guest.id)])
  const asked = (Array.isArray(input.personas) ? input.personas : []).filter(
    (persona): persona is PersonaId => typeof persona === "string" && known.has(persona),
  )
  const roster: PersonaId[] =
    asked.length > 0 ? asked : [...DEFAULT_PERSONA_ORDER, ...guests.map((guest) => guest.id)]
  const cards = rosterCards(roster, guests)

  if (!input.wantsLive || input.blocked) {
    const context = buildLatticeContext(input.project.document.story)
    const system = buildSystemInstruction(roster, SHORT_ANSWER_RULES, guests)
    const explanation = input.wantsLive && input.blocked ? ` A live call was asked for but ${input.blocked}.` : ""
    return {
      text:
        `Dry run: nothing was sent to a model.${explanation}\n\n` +
        `Model that would answer: ${MODEL_ID}\n` +
        `Story carried as: ${context.mode} (${context.characters} characters)\n\n` +
        `--- system instruction ---\n${system}`,
      unresolved: [],
      provenance: {
        model_id: `${MODEL_ID} (not called)`,
        context_mode: context.mode,
        context_characters: context.characters,
      },
      live: false,
      reason: input.blocked ?? "dry run requested",
      roster: cards,
    }
  }

  const response = await runAgentTurn(new AnthropicAgentModel(), {
    story: input.project.document.story,
    message: input.message,
    history: input.history,
    personas: roster,
    extraPersonas: guests,
    additionalInstruction: SHORT_ANSWER_RULES,
  })

  return {
    text: response.text,
    segments: response.segments,
    unresolved: response.links
      .filter((link: LinkCheck) => !link.resolved)
      .map((link: LinkCheck) => `${link.link.kind}:${link.link.id}`),
    provenance: response.provenance,
    live: true,
    roster: cards,
  }
}
