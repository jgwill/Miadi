#!/usr/bin/env node
// Bring the canonical terminology and example stories into this package.
// Terminology is authored as JSON blocks inside markdown in the protocol repo;
// this turns them into data the teaching surface can render, and copies the
// example documents verbatim so an export is a copy.
import { createHash } from 'node:crypto'
import { copyFileSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const pkgRoot = resolve(here, '..')

const REPO_CANDIDATES = [
  process.env.NCP_CANONICAL_REPO,
  '/workspace/repos/avadisabelle/holisticagnostic-narrative-context-protocol',
].filter(Boolean)

function findRepo() {
  for (const candidate of REPO_CANDIDATES) {
    try {
      readdirSync(join(candidate, 'docs/terminology'))
      return candidate
    } catch {
      /* next */
    }
  }
  throw new Error(`protocol repo not found. Set NCP_CANONICAL_REPO. Tried:\n  ${REPO_CANDIDATES.join('\n  ')}`)
}

const repoRoot = findRepo()
const terminologyDir = join(repoRoot, 'docs/terminology')

const TITLE = /^#{1,3}\s+(.+)$/m
const JSON_BLOCK = /```json\s*([\s\S]*?)```/

function slugOf(fileName) {
  return fileName
    .replace(/^\d+\./, '')
    .replace(/\.md$/, '')
    .toLowerCase()
}

const sections = []
const legacyTerms = []

for (const fileName of readdirSync(terminologyDir).sort()) {
  if (!fileName.endsWith('.md')) continue
  const raw = readFileSync(join(terminologyDir, fileName), 'utf8')
  const title = TITLE.exec(raw)?.[1]?.trim() ?? slugOf(fileName)
  const block = JSON_BLOCK.exec(raw)

  if (block) {
    const entries = JSON.parse(block[1])
    const intro = raw
      .slice(0, block.index)
      .replace(TITLE, '')
      .trim()
    sections.push({ slug: slugOf(fileName), file: fileName, title, intro, entries })
    continue
  }

  // The Dramatica alignment file is a markdown table of legacy → canonical terms.
  for (const line of raw.split('\n')) {
    const cells = line.split('|').map((cell) => cell.trim())
    if (cells.length !== 4) continue
    const [, previous, dramatica] = cells
    if (!previous || !dramatica) continue
    if (/^-+$/.test(previous) || previous === 'Previous NCP Term') continue
    legacyTerms.push({ previous, dramatica })
  }
}

const terminology = {
  source_repo: repoRoot,
  synced_at: new Date().toISOString().slice(0, 10),
  sections,
  legacy_terms: legacyTerms,
}

mkdirSync(resolve(pkgRoot, 'assets'), { recursive: true })
writeFileSync(resolve(pkgRoot, 'assets/terminology.json'), `${JSON.stringify(terminology, null, 2)}\n`)

const generated = [
  '// GENERATED FILE — do not edit by hand.',
  '// Regenerate with: npm run sync-docs (scripts/sync-canonical-docs.mjs)',
  `// Source: ${repoRoot}/docs/terminology`,
  '',
  "import type { TerminologyIndex } from './types.js'",
  '',
  `export const TERMINOLOGY: TerminologyIndex = ${JSON.stringify(terminology, null, 2)} as TerminologyIndex`,
  '',
].join('\n')
mkdirSync(resolve(pkgRoot, 'src/terminology'), { recursive: true })
writeFileSync(resolve(pkgRoot, 'src/terminology/generated.ts'), generated)

// A compact map of just the label→identifier pairs the schema layer needs, so
// `/schema` never drags the whole terminology table into a browser bundle.
function mapFrom(slug, labelField, valueField) {
  const section = sections.find((entry) => entry.slug === slug)
  const pairs = []
  for (const entry of section?.entries ?? []) {
    const label = entry[labelField]
    const value = entry[valueField]
    if (typeof label === 'string' && typeof value === 'string') pairs.push([label.trim().toLowerCase(), value])
  }
  return pairs
}

const povPairs = []
for (const entry of sections.find((section) => section.slug === 'perspectives')?.entries ?? []) {
  const pov = entry.author_structural_pov
  if (typeof pov !== 'string') continue
  for (const field of ['context', 'appreciation']) {
    const label = entry[field]
    if (typeof label === 'string') povPairs.push([label.trim().toLowerCase(), pov])
  }
}

const termMap = {
  appreciation_by_label: mapFrom('appreciations-of-narrative', 'appreciation', 'kind'),
  dynamic_by_label: mapFrom('dynamics', 'dynamic', 'identifier'),
  pov_by_context: povPairs,
  legacy_to_dramatica: legacyTerms.map((term) => [term.previous.trim().toLowerCase(), term.dramatica]),
}

writeFileSync(
  resolve(pkgRoot, 'src/schema/generated-terms.ts'),
  [
    '// GENERATED FILE — do not edit by hand.',
    '// Regenerate with: npm run sync-docs (scripts/sync-canonical-docs.mjs)',
    `// Source: ${terminologyDir}`,
    '//',
    '// Only the label→identifier pairs the schema layer needs. The full',
    '// terminology table lives in src/terminology/generated.ts and is reached',
    '// through the `/terminology` subpath alone.',
    '',
    `export const TERM_MAP = ${JSON.stringify(termMap, null, 2)} as const`,
    '',
  ].join('\n'),
)
console.log(
  `wrote src/schema/generated-terms.ts (${termMap.appreciation_by_label.length} appreciations, ` +
    `${termMap.dynamic_by_label.length} dynamics, ${termMap.pov_by_context.length} pov labels, ` +
    `${termMap.legacy_to_dramatica.length} legacy terms)`,
)

// Example documents, copied verbatim with a hash each.
const examplesDir = join(repoRoot, 'examples')
const outExamples = resolve(pkgRoot, 'assets/examples')
mkdirSync(outExamples, { recursive: true })
const WANTED = new Set([
  'weaver_of_words__the_catalyst_of_change_251101.json',
  'example-story.json',
  'the-shawshank-redemption.json',
  'anora.json',
])
const copied = []
for (const fileName of readdirSync(examplesDir).sort()) {
  if (!WANTED.has(fileName)) continue
  copyFileSync(join(examplesDir, fileName), join(outExamples, fileName))
  const bytes = readFileSync(join(examplesDir, fileName))
  copied.push({ file: fileName, bytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex') })
}
writeFileSync(
  resolve(pkgRoot, 'assets/examples/PROVENANCE.json'),
  `${JSON.stringify({ source_repo: repoRoot, synced_at: new Date().toISOString(), files: copied }, null, 2)}\n`,
)

console.log(`synced terminology from ${terminologyDir}`)
for (const section of sections) console.log(`  ${section.slug}: ${section.entries.length} entries`)
console.log(`  legacy terms: ${legacyTerms.length}`)
console.log(`synced ${copied.length} example documents`)
for (const entry of copied) console.log(`  ${entry.file} (${entry.bytes} bytes)`)
