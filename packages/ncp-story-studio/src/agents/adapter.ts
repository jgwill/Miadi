// Provider-neutral agent layer. The studio knows about personas, the lattice,
// and the link protocol; it knows nothing about a vendor SDK. A host implements
// `AgentModel` around whatever it already has.
import { buildLatticeContext, type LatticeContextOptions } from './context.js'
import { checkLinks, formatLink, parseAgentMessage, type LinkCheck, type MessageSegment } from './links.js'
import { DEFAULT_PERSONA_ORDER, personaRoster, type Persona, type PersonaId } from './personas.js'
import type { Story } from '../schema/types.js'

export interface AgentTurn {
  role: 'user' | 'agent'
  content: string
}

/** What a model implementation receives. Roles are already normalized. */
export interface AgentModelInput {
  system: string
  history: { role: 'user' | 'model'; text: string }[]
  prompt: string
}

export interface AgentModel {
  /** Identifier for the record: which model answered. */
  readonly id: string
  generate(input: AgentModelInput): Promise<string>
}

export interface AgentRequest {
  story: Story
  message: string
  history?: AgentTurn[]
  /** Which personas may answer. Default: all three, in order. */
  personas?: PersonaId[]
  /** Reading positions this story brings, beyond the three built in. */
  extraPersonas?: Persona[]
  context?: LatticeContextOptions
  /** Extra instruction the host appends, e.g. a governance constraint. */
  additionalInstruction?: string
}

export interface AgentResponse {
  /** Raw model text, links intact. */
  text: string
  /** The same text split for rendering. */
  segments: MessageSegment[]
  /** Every link with whether it resolves against the story. */
  links: LinkCheck[]
  /** Which model produced it, and how the story was carried. */
  provenance: {
    model_id: string
    context_mode: 'full' | 'digest'
    context_characters: number
    personas: PersonaId[]
    at: string
  }
}

/**
 * The system instruction: who is speaking, and the one output rule.
 * `extraPersonas` registers reading positions a story brings with it.
 */
export function buildSystemInstruction(
  personas: PersonaId[] = DEFAULT_PERSONA_ORDER,
  extra?: string,
  extraPersonas: readonly Persona[] = [],
): string {
  const resolved = personaRoster(personas, extraPersonas)
  const roster = (resolved.length > 0 ? resolved : personaRoster(DEFAULT_PERSONA_ORDER))
    .map((p) => `- ${p.glyph} ${p.display} — ${p.role}. Focus: ${p.focus}. Voice: ${p.voice}`)
    .join('\n')

  return [
    'You are reading a story held as a Narrative Context Protocol (NCP) lattice.',
    'The lattice separates subtext (perspectives, players, dynamics, storypoints, storybeats) from storytelling (overviews, moments).',
    '',
    'You answer as these reading positions, each in its own short passage, in this order:',
    roster,
    '',
    'Rules:',
    '- Answer directly. No preamble about what you are about to do.',
    '- Never print a raw element id in prose. Reference an element with a link instead.',
    `- Link syntax, exactly: ${formatLink('Beat', 'beat-id', 'what it is')}. Kinds: Beat, Player, Perspective, Point.`,
    '- Only reference ids that exist in the lattice you were given.',
    '- When the lattice does not say something, say that it does not, rather than inventing it.',
    extra ?? '',
  ]
    .filter((line) => line.length > 0)
    .join('\n')
}

/** Run one turn: build the prompt, call the model, parse what comes back. */
export async function runAgentTurn(model: AgentModel, request: AgentRequest): Promise<AgentResponse> {
  const personas = request.personas ?? DEFAULT_PERSONA_ORDER
  const context = buildLatticeContext(request.story, request.context)
  const system = buildSystemInstruction(personas, request.additionalInstruction, request.extraPersonas)
  const history = (request.history ?? []).map((turn) => ({
    role: turn.role === 'agent' ? ('model' as const) : ('user' as const),
    text: turn.content,
  }))
  const prompt = `${context.text}\n\n${request.message}`

  const text = await model.generate({ system, history, prompt })

  return {
    text,
    segments: parseAgentMessage(text),
    links: checkLinks(text, request.story),
    provenance: {
      model_id: model.id,
      context_mode: context.mode,
      context_characters: context.characters,
      personas,
      at: new Date().toISOString(),
    },
  }
}

/** A model that returns a fixed reply. For tests and for offline demos. */
export class StaticAgentModel implements AgentModel {
  readonly id: string
  constructor(
    private readonly reply: string,
    id = 'static',
  ) {
    this.id = id
  }

  async generate(): Promise<string> {
    return this.reply
  }
}
