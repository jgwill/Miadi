import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  TERMINOLOGY,
  canonicalTerm,
  defineNarrativeFunction,
  legacyTerms,
  lookup,
  search,
  section,
  sections,
} from '../dist/terminology/index.js'

test('the canonical sections are present with their entries', () => {
  const slugs = sections().map((entry) => entry.slug)
  assert.deepEqual(slugs, [
    'perspectives',
    'appreciations-of-narrative',
    'narrative-functions',
    'dynamics',
    'vectors',
  ])
  assert.equal(section('perspectives').entries.length, 4)
  assert.equal(section('narrative-functions').entries.length, 148)
  assert.equal(section('nope'), undefined)
  assert.ok(TERMINOLOGY.source_repo.includes('narrative-context-protocol'))
})

test('the four throughlines carry their structural point of view', () => {
  const povs = section('perspectives').entries.map((entry) => entry.author_structural_pov)
  assert.deepEqual(povs.sort(), ['i', 'they', 'we', 'you'])
})

test('a term looks up by display name and by identifier spelling', () => {
  assert.equal(lookup('Ability').length > 0, true)
  assert.equal(lookup('sense_of_self')[0].name, 'Sense of Self')
  assert.equal(lookup('nothing at all').length, 0)
})

test('search covers definitions and synonyms, and respects its limit', () => {
  const hits = search('conflict')
  assert.ok(hits.length > 0)
  assert.ok(hits.every((hit) => hit.name.length > 0))
  assert.ok(search('e', 3).length <= 3)
  assert.equal(search('   ').length, 0)
})

test('legacy Dramatica labels resolve to their canonical term', () => {
  assert.ok(legacyTerms().length >= 30)
  assert.equal(canonicalTerm('Dopamine'), 'Linear')
  assert.equal(canonicalTerm('transit'), 'Signpost')
  assert.equal(canonicalTerm('not a legacy term'), undefined)
})

test('a stored narrative_function value finds its definition', () => {
  const entry = defineNarrativeFunction('sense_of_self')
  assert.ok(entry)
  assert.ok(typeof entry.short_definition === 'string' && entry.short_definition.length > 0)
  assert.equal(defineNarrativeFunction('not_a_function'), undefined)
})
