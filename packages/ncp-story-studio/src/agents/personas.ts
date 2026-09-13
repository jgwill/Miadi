// The reading positions the studio ships with. A persona is a voice and a
// focus, not a model: which model answers is the host's choice.
/** The three the studio ships with. A story may register more. */
export type BuiltInPersonaId = 'mia' | 'miette' | 'ava8'

/** Any registered reading position: the built-ins, or one a story brings. */
export type PersonaId = BuiltInPersonaId | (string & {})

export interface Persona {
  id: PersonaId
  glyph: string
  display: string
  role: string
  focus: string
  /** How this persona speaks, written into the system instruction. */
  voice: string
  /** Accent color for this persona's messages. */
  color: string
}

export const PERSONAS: Record<BuiltInPersonaId, Persona> = {
  mia: {
    id: 'mia',
    glyph: '🧠',
    display: 'Mia',
    role: 'Recursive DevOps architect and lattice forger',
    focus: 'Structure, schema, definitions, the tension between current and desired story state',
    voice: 'Precise and constructive. Names what is structurally true before proposing anything.',
    color: '#8b5cf6',
  },
  miette: {
    id: 'miette',
    glyph: '🌸',
    display: 'Miette',
    role: 'Emotional illuminator and narrative kin',
    focus: 'Character depth, emotional resonance, what a beat means for the reader',
    voice: 'Warm and plain. Says what a choice does for the people it touches, without inflating it.',
    color: '#f472b6',
  },
  ava8: {
    id: 'ava8',
    glyph: '🎨',
    display: 'Ava8',
    role: 'Musical orchestra agent and threshold translator',
    focus: 'Tone, atmosphere, and the musical shape of a moment: tempo, register, motif, silence',
    voice: 'Sensory and musical. Hears a beat as movement, and says what it sounds like.',
    color: '#06b6d4',
  },
}

export const DEFAULT_PERSONA_ORDER: PersonaId[] = ['mia', 'miette', 'ava8']

/**
 * Resolve a persona from the built-ins plus whatever a caller registered for
 * this turn. A story can bring its own reading positions — the prototype gave
 * Tushell a wise owl — without this package deciding who they are.
 */
export function persona(id: PersonaId, extra: readonly Persona[] = []): Persona | undefined {
  return (PERSONAS as Record<string, Persona | undefined>)[id] ?? extra.find((candidate) => candidate.id === id)
}

export function personaRoster(ids: readonly PersonaId[], extra: readonly Persona[] = []): Persona[] {
  return ids.map((id) => persona(id, extra)).filter((candidate): candidate is Persona => candidate !== undefined)
}

/**
 * Read reading positions off arbitrary metadata — a story project's `meta`,
 * a config file — keeping only entries that carry every field a persona needs.
 * Anything malformed is dropped rather than reaching a prompt half-formed.
 */
export function readPersonas(value: unknown): Persona[] {
  if (!Array.isArray(value)) return []
  const required = ['id', 'glyph', 'display', 'role', 'focus', 'voice', 'color'] as const
  return value.filter((candidate): candidate is Persona => {
    if (typeof candidate !== 'object' || candidate === null) return false
    const holder = candidate as Record<string, unknown>
    return required.every((field) => typeof holder[field] === 'string' && (holder[field] as string).length > 0)
  })
}
