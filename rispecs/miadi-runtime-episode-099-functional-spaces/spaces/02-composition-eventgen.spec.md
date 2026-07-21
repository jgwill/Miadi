# Space 02: Composition Eventgen

Issue: `jgwill/Miadi#457`

## Desired Outcome

Miadi-runtime can parse Episode 099-style `composition.json` files and emit deterministic Lane A `miadi.*` events that preserve labels, paths, counts, and relations.

## Current Reality

The revised plan names Phase 0 and Phase 1 as the safest first slice. Episode 099 already has a composition with one clip and two text entries, while Episode 090 provides a richer precedent with clips, texts, and images.

## Runtime Responsibility

- read a composition manifest
- normalize clip, transcription, and image entries
- emit Lane A event records
- preserve source labels exactly
- support dry-run output and fixture writing
- compare output with known sample-event parity

## Inputs

- `/home/mia/workspace/chronicles/miadi/miadi-chronicle/_ilex/ep099-rel2-ep075-pers-relationelle-and-event-driven-rel2-ep090/composition.json`
- `/home/mia/workspace/chronicles/miadi/miadi-chronicle/_ilex/ep090-networking-ceremony/composition.json`
- `../episode-099-review-loop/fixtures/episode099-event-catalog.json`

## Outputs

- `miadi.composition.manifest.observed`
- `miadi.composition.clip.added`
- `miadi.composition.transcription.added`
- `miadi.composition.image.added`
- optional fixture file for parity comparison

## Authority

This space creates observation events only. It does not create review decisions, approval, or execution authority.

## Acceptance Criteria

- Episode 099 emits counts matching 1 clip, 2 transcriptions, 0 images.
- Episode 090 emits counts matching 4 clips, 7 texts, 3 images.
- Event labels are not paraphrased.
- Dry-run mode writes no durable state.
