# @miadi/pde-core

A prompt decomposition as a person reads it. No React, no file system, no network.

A decomposition (written by `miaco decompose run`, package `mia-co`) splits a request into a primary intent, secondary intents, four directions, what the work needs and makes, an ordered action stack and the ambiguities it flagged. From `mia-co` 0.21.0 a settle pass (`miaco decompose run --yolo`, or `miaco decompose settle --pde <uuid>`) answers what the request's words, the files or the commits already answer, completes the actions already done, and leaves only the questions the author can answer. This package reads both.

```ts
import { normalizeDecomposition, readSettlement, readingCounts, decompositionVocabulary, sunwise } from "@miadi/pde-core";

const stored = JSON.parse(await readFile(".pde/<stamp>--<uuid>/pde-<uuid>.json", "utf8"));
const result = normalizeDecomposition(stored.result);  // every list present, any miaco version
const reading = readSettlement(stored);                 // forAuthor, unsettled, settled, doneActions, openActions
readingCounts(stored);                                  // { forAuthor, unsettled, settled, actionsDone, actionsTotal }
```

## Directions

`decompositionVocabulary` names each direction as the `decomposition` vocabulary of `@medicine-wheel/ontology-core` does (east Vision, south Analysis, west Validation, north Action), with the question the decomposer sorts by ("What is being asked?", "What needs to be learned?", "What needs reflection?", "What executes the cycle?"). Every decomposition written so far was sorted by it. Other vocabularies read west and north differently; a record is read in the vocabulary it was written in. `PDE_DIRECTION_ORDER` and `sunwise()` keep the order east, south, west, north.

## Exports

| export | |
|---|---|
| `normalizeDecomposition(raw)` | a whole `DecompositionResult` from any record; never throws |
| `readSettlement(stored)` | the reading of a settled (or never settled) record |
| `readingCounts(stored)` | the numbers a list shows |
| `decompositionVocabulary`, `PDE_DIRECTION_ORDER`, `sunwise(d, step)` | directions |
| types | `StoredDecomposition`, `DecompositionResult`, `AmbiguityFlag` (`owner`, `question`), `ActionItem` (`evidence`), `PdeSettlementRecord`, `SettledItem`, `SettlementReading`, `AuthorQuestion` |

The React cards are `@miadi/pde-ui`.

MIT
