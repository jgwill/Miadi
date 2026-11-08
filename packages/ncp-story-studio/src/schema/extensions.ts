// Fields this workspace adds beyond the canonical schema. Declaring them here
// is the difference between an extension and a drift: a consumer can ask what
// it is reading and why the field exists.
export interface DeclaredExtension {
  /** Stable identifier, `<element>.<field>`. */
  id: string
  /** Where the field is attached. */
  element: 'perspective' | 'player' | 'dynamic' | 'storypoint' | 'storybeat'
  field: string
  /** Why it exists, in one sentence. */
  rationale: string
  /** Where the field came from. */
  origin: string
}

export const DECLARED_EXTENSIONS: readonly DeclaredExtension[] = [
  {
    id: 'perspective.throughline',
    element: 'perspective',
    field: 'throughline',
    rationale: 'Carries the Dramatica throughline label so a view can name a perspective without deriving it.',
    origin: 'ncp-story-studio prototype types.ts',
  },
  {
    id: 'player.motivations',
    element: 'player',
    field: 'motivations',
    rationale: 'Holds per-player narrative-function motivations, which the canonical player object has no place for.',
    origin: 'ncp-story-studio prototype types.ts',
  },
  {
    id: 'dynamic.custom_dynamic',
    element: 'dynamic',
    field: 'custom_dynamic',
    rationale: 'Names a dynamic outside the canonical set, which design-vocabulary sources routinely do.',
    origin: 'ncp-story-studio, symmetric with storypoint.custom_appreciation',
  },
  {
    id: 'dynamic.custom_vector',
    element: 'dynamic',
    field: 'custom_vector',
    rationale: 'Names a vector outside the canonical set.',
    origin: 'ncp-story-studio, symmetric with storypoint.custom_appreciation',
  },
  {
    id: 'storypoint.custom_appreciation',
    element: 'storypoint',
    field: 'custom_appreciation',
    rationale: 'Names an appreciation outside the canonical closed set instead of silently violating it.',
    origin: 'ncp-story-studio prototype types.ts',
  },
  {
    id: 'storypoint.custom_narrative_function',
    element: 'storypoint',
    field: 'custom_narrative_function',
    rationale: 'Names a narrative function outside the canonical closed set instead of silently violating it.',
    origin: 'ncp-story-studio prototype types.ts',
  },
  {
    id: 'storybeat.custom_narrative_function',
    element: 'storybeat',
    field: 'custom_narrative_function',
    rationale: 'The storypoint escape hatch, applied to beats for symmetry.',
    origin: 'ncp-story-studio, symmetric with storypoint.custom_narrative_function',
  },
] as const

const BY_ELEMENT = new Map<string, Set<string>>()
for (const extension of DECLARED_EXTENSIONS) {
  const fields = BY_ELEMENT.get(extension.element) ?? new Set<string>()
  fields.add(extension.field)
  BY_ELEMENT.set(extension.element, fields)
}

export function isDeclaredExtension(element: DeclaredExtension['element'], field: string): boolean {
  return BY_ELEMENT.get(element)?.has(field) === true
}
