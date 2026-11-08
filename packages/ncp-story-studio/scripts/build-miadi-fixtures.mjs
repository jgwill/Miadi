#!/usr/bin/env node
// The prototype's own narratives, brought across as NCP documents.
//
// Five of them (`assets/examples/miadi/*.json`) are the prototype's TypeScript
// `Story` objects, serialized: they were already NCP-shaped, so the port is a
// rename of the legacy `pov` field, which the reader now does.
//
// Catalyst of Change is different. Its source document is written in the
// design vocabulary (`assets/examples/weaver_of_words__…json`), and the
// prototype carried the missing structure — each beat's appreciation, narrative
// function and tone triad — in a separate table, plus a genre and logline it
// stated in code. This merges the two into one document, so the story arrives
// with the tones the prototype gave it instead of none. The prototype's own
// adapter is NOT used: it dropped 22 of the 23 moments and 4 of the 5 overviews.
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const pkgRoot = resolve(here, '..')

const { readNcp } = await import(resolve(pkgRoot, 'dist/schema/index.js'))

const SOURCE = resolve(pkgRoot, 'assets/examples/weaver_of_words__the_catalyst_of_change_251101.json')
const ENRICHMENT = resolve(pkgRoot, 'assets/examples/miadi/catalyst-beat-enrichment.json')
const OUT = resolve(pkgRoot, 'assets/examples/miadi/catalyst-of-change.json')

// Stated in the prototype's `adaptCatalystStory`, which is the only place the
// story's genre and logline are written down.
const GENRE = 'Metaphysical Drama'
const LOGLINE =
  "A perfectionist writer discovers her late grandmother's magical journal, learning that true art " +
  'requires the courage to be imperfect and seen.'

const rawSource = readFileSync(SOURCE, 'utf8')
const enrichment = JSON.parse(readFileSync(ENRICHMENT, 'utf8'))
const { document, dialect, notes } = readNcp(JSON.parse(rawSource), {
  storyOverrides: { genre: GENRE, logline: LOGLINE },
})

let enriched = 0
let unmatched = 0
for (const narrative of document.story.narratives) {
  for (const beat of narrative.subtext.storybeats) {
    const entry = enrichment[String(beat.sequence)]
    if (!entry) {
      unmatched += 1
      continue
    }
    if (entry.appreciation) beat.appreciation = entry.appreciation
    if (entry.narrative_function) {
      beat.narrative_function = entry.narrative_function
      delete beat.custom_narrative_function
    }
    if (entry.tones) beat.tones = entry.tones
    enriched += 1
  }
}

writeFileSync(OUT, `${JSON.stringify(document, null, 2)}\n`)

const narrative = document.story.narratives[0]
console.log(`built ${OUT}`)
console.log(`  source dialect: ${dialect}, ${notes.length} read notes`)
console.log(`  source sha256: ${createHash('sha256').update(rawSource).digest('hex')}`)
console.log(
  `  beats ${narrative.subtext.storybeats.length} (${enriched} enriched, ${unmatched} without an entry), ` +
    `moments ${narrative.storytelling.moments.length}, overviews ${narrative.storytelling.overviews.length}`,
)
