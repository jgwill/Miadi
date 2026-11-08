#!/usr/bin/env node
// Sync the canonical NCP JSON Schema into this package and regenerate the
// enum surface from it. The canonical schema is authored in
// avadisabelle/holisticagnostic-narrative-context-protocol; this package is a
// consumer, never the author. Every sync stamps where the bytes came from and
// their sha256 so drift is visible instead of silent (PHASES.md risk R3).
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const pkgRoot = resolve(here, '..')

const CANDIDATES = [
  process.env.NCP_CANONICAL_SCHEMA,
  '/workspace/repos/avadisabelle/holisticagnostic-narrative-context-protocol/schema/ncp-schema.json',
].filter(Boolean)

function findSource() {
  for (const candidate of CANDIDATES) {
    try {
      return { path: candidate, raw: readFileSync(candidate, 'utf8') }
    } catch {
      /* try the next candidate */
    }
  }
  throw new Error(
    `canonical NCP schema not found. Set NCP_CANONICAL_SCHEMA or check out the protocol repo. Tried:\n  ${CANDIDATES.join('\n  ')}`,
  )
}

const { path: sourcePath, raw } = findSource()
const sha256 = createHash('sha256').update(raw).digest('hex')
const schema = JSON.parse(raw)

const narratives = schema.properties.story.properties.narratives.items.properties
const subtext = narratives.subtext.properties
const storytelling = narratives.storytelling.properties

function enumOf(node, ...path) {
  let cursor = node
  for (const key of path) cursor = cursor?.[key]
  const values = cursor?.enum
  if (!Array.isArray(values) || values.length === 0) {
    throw new Error(`no enum at ${path.join('.')} — the canonical schema shape changed`)
  }
  return values
}

const enums = {
  AUTHOR_STRUCTURAL_POV: enumOf(subtext, 'perspectives', 'items', 'properties', 'author_structural_pov'),
  DYNAMIC_KINDS: enumOf(subtext, 'dynamics', 'items', 'properties', 'dynamic'),
  DYNAMIC_VECTORS: enumOf(subtext, 'dynamics', 'items', 'properties', 'vector'),
  STORYPOINT_APPRECIATIONS: enumOf(subtext, 'storypoints', 'items', 'properties', 'appreciation'),
  STORYPOINT_NARRATIVE_FUNCTIONS: enumOf(subtext, 'storypoints', 'items', 'properties', 'narrative_function'),
  STORYBEAT_APPRECIATIONS: enumOf(subtext, 'storybeats', 'items', 'properties', 'appreciation'),
  STORYBEAT_NARRATIVE_FUNCTIONS: enumOf(subtext, 'storybeats', 'items', 'properties', 'narrative_function'),
  TONE_ABSTRACTION: enumOf(subtext, 'storybeats', 'items', 'properties', 'tones', 'properties', 'abstraction'),
  TONE_SPATIAL: enumOf(subtext, 'storybeats', 'items', 'properties', 'tones', 'properties', 'spatial'),
  TONE_TEMPORAL: enumOf(subtext, 'storybeats', 'items', 'properties', 'tones', 'properties', 'temporal'),
  AUDIENCE_EXPERIENTIAL_POV: enumOf(storytelling, 'moments', 'items', 'properties', 'audience_experiential_pov'),
  MOMENT_FABRIC_TYPES: enumOf(storytelling, 'moments', 'items', 'properties', 'fabric', 'items', 'properties', 'type'),
}

const typeNames = {
  AUTHOR_STRUCTURAL_POV: 'AuthorStructuralPov',
  DYNAMIC_KINDS: 'DynamicKind',
  DYNAMIC_VECTORS: 'DynamicVector',
  STORYPOINT_APPRECIATIONS: 'StorypointAppreciation',
  STORYPOINT_NARRATIVE_FUNCTIONS: 'StorypointNarrativeFunction',
  STORYBEAT_APPRECIATIONS: 'StorybeatAppreciation',
  STORYBEAT_NARRATIVE_FUNCTIONS: 'StorybeatNarrativeFunction',
  TONE_ABSTRACTION: 'ToneAbstraction',
  TONE_SPATIAL: 'ToneSpatial',
  TONE_TEMPORAL: 'ToneTemporal',
  AUDIENCE_EXPERIENTIAL_POV: 'AudienceExperientialPov',
  MOMENT_FABRIC_TYPES: 'MomentFabricType',
}

// The schema's own `required` lists, so `requireCanonicalFields` enforces what
// the schema says rather than a hand-picked subset.
const requiredLists = {
  story: schema.properties.story.required ?? [],
  narrative: schema.properties.story.properties.narratives.items.required ?? [],
  subtext: narratives.subtext.required ?? [],
  storytelling: narratives.storytelling.required ?? [],
  perspective: subtext.perspectives.items.required ?? [],
  player: subtext.players.items.required ?? [],
  dynamic: subtext.dynamics.items.required ?? [],
  storypoint: subtext.storypoints.items.required ?? [],
  storybeat: subtext.storybeats.items.required ?? [],
  moment: storytelling.moments.items.required ?? [],
}

// `storybeat.sequence` is a oneOf: one branch per appreciation, each with its
// own maximum ("For Signposts (1-4)", "For Progressions (1-16)", …). The ranges
// are read from those branches rather than restated here.
const sequenceNode = subtext.storybeats.items.properties.sequence ?? {}
const sequenceBranches = Array.isArray(sequenceNode.oneOf) ? sequenceNode.oneOf : [sequenceNode]
const sequenceRanges = {}
let sequenceMinimum = null
for (const branch of sequenceBranches) {
  if (typeof branch.minimum === 'number') {
    sequenceMinimum = sequenceMinimum === null ? branch.minimum : Math.min(sequenceMinimum, branch.minimum)
  }
  const described = typeof branch.description === 'string' ? branch.description.toLowerCase() : ''
  for (const appreciation of enums.STORYBEAT_APPRECIATIONS) {
    if (described.includes(appreciation)) {
      sequenceRanges[appreciation] = {
        minimum: branch.minimum ?? null,
        maximum: branch.maximum ?? null,
      }
    }
  }
}

const sequenceConstraints = {
  minimum: sequenceMinimum,
  type: sequenceBranches[0]?.type ?? null,
  ranges: sequenceRanges,
}

const lines = [
  '// GENERATED FILE — do not edit by hand.',
  '// Regenerate with: npm run sync-schema (scripts/sync-canonical-schema.mjs)',
  `// Source: ${sourcePath}`,
  `// sha256: ${sha256}`,
  '',
  'export const CANONICAL_SCHEMA_PROVENANCE = {',
  `  source_path: ${JSON.stringify(sourcePath)},`,
  `  sha256: ${JSON.stringify(sha256)},`,
  `  synced_at: ${JSON.stringify(new Date().toISOString().slice(0, 10))},`,
  `  schema_title: ${JSON.stringify(schema.title ?? null)},`,
  `  declared_schema_version: ${JSON.stringify(schema.properties.schema_version?.description ?? null)},`,
  '} as const',
  '',
]

lines.push('/** The canonical schema\'s own `required` lists, by element. */')
lines.push(`export const CANONICAL_REQUIRED = ${JSON.stringify(requiredLists, null, 2)} as const`)
lines.push('')
lines.push('/** What the canonical schema says about `storybeat.sequence`. */')
lines.push(`export const SEQUENCE_CONSTRAINTS = ${JSON.stringify(sequenceConstraints, null, 2)} as const`)
lines.push('')

for (const [constName, values] of Object.entries(enums)) {
  const typeName = typeNames[constName]
  lines.push(`export const ${constName} = [`)
  for (const value of values) lines.push(`  ${JSON.stringify(value)},`)
  lines.push('] as const')
  lines.push(`export type ${typeName} = (typeof ${constName})[number]`)
  lines.push('')
}

mkdirSync(resolve(pkgRoot, 'assets'), { recursive: true })
writeFileSync(resolve(pkgRoot, 'assets/ncp-schema.json'), raw)
writeFileSync(
  resolve(pkgRoot, 'assets/PROVENANCE.json'),
  `${JSON.stringify({ source_path: sourcePath, sha256, synced_at: new Date().toISOString() }, null, 2)}\n`,
)
writeFileSync(resolve(pkgRoot, 'src/schema/generated.ts'), `${lines.join('\n')}`)

console.log(`synced canonical schema from ${sourcePath}`)
console.log(`  sha256 ${sha256}`)
for (const [name, values] of Object.entries(enums)) console.log(`  ${name}: ${values.length}`)
