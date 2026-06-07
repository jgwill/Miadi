import { describe, it } from 'node:test'
import * as assert from 'node:assert/strict'

import {
  LATTICE_LIST_DEFAULT_PATTERN,
  normalizeLatticeListPattern,
  stripLatticeListPrefix,
  buildLatticeKeyList,
} from './lattice-listing'

describe('normalizeLatticeListPattern', () => {
  it('returns default pattern when no argument is provided', () => {
    assert.equal(normalizeLatticeListPattern(), LATTICE_LIST_DEFAULT_PATTERN)
    assert.equal(normalizeLatticeListPattern(undefined), LATTICE_LIST_DEFAULT_PATTERN)
  })

  it('prefixes bare patterns with "lattices:"', () => {
    assert.equal(normalizeLatticeListPattern('foo*'), 'lattices:foo*')
  })

  it('leaves patterns already starting with "lattices:" unchanged', () => {
    assert.equal(normalizeLatticeListPattern('lattices:foo*'), 'lattices:foo*')
  })

  it('leaves patterns already starting with "lattice:" unchanged', () => {
    assert.equal(normalizeLatticeListPattern('lattice:foo'), 'lattice:foo')
  })
})

describe('stripLatticeListPrefix', () => {
  it('strips "lattices:" prefix', () => {
    assert.equal(stripLatticeListPrefix('lattices:abc'), 'abc')
  })

  it('strips "lattice:" prefix', () => {
    assert.equal(stripLatticeListPrefix('lattice:abc'), 'abc')
  })

  it('returns key unchanged when no known prefix is present', () => {
    assert.equal(stripLatticeListPrefix('abc'), 'abc')
  })
})

describe('buildLatticeKeyList', () => {
  it('builds correct payload respecting limit and scanLimit', () => {
    const rawKeys = ['lattices:a', 'lattices:b', 'lattice:c']
    const result = buildLatticeKeyList(rawKeys, 'lattices:*', 2, 10)

    assert.equal(result.pattern, 'lattices:*')
    assert.equal(result.total, 3)
    assert.equal(result.limit, 2)
    assert.equal(result.count, 2)
    assert.deepEqual(result.keys, ['a', 'b'])
  })
})
