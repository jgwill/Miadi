# RISE Specification: a decomposition a person can read — `@miadi/pde-core` and `@miadi/pde-ui`

## Status: 📋 PROPOSED (this commit) · Issue: jgwill/Miadi#1081

Phase 1 of the milestone. Implementation follows in separate commits. Companion: jgwill/mia-code `rispecs/miaco/decompose-settle.rispec.md` (jgwill/mia-code#99), which produces the settlement this reading shows.

## R — Reverse Engineering

### Current reality (read 2026-11-22)

- **Where the reading lives.** `app/pde/[uuid]/page.tsx` (424 lines) renders the record inline: a title card, a provenance line, four `DirectionCard`s in a grid, the action stack, the ambiguity flags, then secondary intents, context, outputs, folder artifacts and structural validation, each as a shadcn card. `components/pde/` holds four components. `lib/pde-types.ts` and `types/pde.ts` hold the types; `lib/pde/` holds the service layer (`fs-store.ts` 419 lines, `tree-reader.ts` 375, `steers.ts`, `steer-runner.ts`, `ceremony-composer.ts`, `redis-schema.ts`). Nothing is importable by another application.
- **What the reading misses.** Nothing tells a person which flags are theirs. The ambiguities come after the action stack. The four directions are four equal cards, so the sunwise order has no start.
- **The first decomposer.** IAIP's `/opt/iaip/app/prompt-decomposer` draws a compass (ACTION north at the top, VISION east at the right, VALIDATION west, ANALYSIS south), and lists the selected direction's items beside it with their confidence. Then four cards: Primary Intent (action as a pill, target, urgency, confidence bar), Secondary Intents (each with its implicit mark and dependency), Context Requirements (files, tools, assumptions), Expected Outputs (artifacts, updates, communications). Its colours are Tailwind amber, red, blue and green, and its direction marks are emoji.
- **The data.** miaco writes `pde-<uuid>.json` (`StoredDecomposition`: `result` with `primary`, `secondary`, `context`, `outputs`, `directions`, `actionStack`, `ambiguities`), and from jgwill/mia-code#99 on, `settlement` and per-flag `owner`/`question`, per-action `evidence`. `memory apply` adds `memory` (jgwill/mia-code#95).

### Qualities worth keeping

IAIP's compass with the selected direction beside it is the clearest way to read four directions at once. The current page's provenance line and folder artifacts tell a person where a record came from. Both stay.

## I — Intent

**Primary intent.** A person opening `/pde/<uuid>` reads, in this order: what was asked, the questions that are theirs, the wheel of the decomposition, the intents and what the work needs and makes, and the actions with what is done. Any application in the factory can draw the same reading by importing two packages.

**Desired state.**

1. `@miadi/pde-core`: the decomposition's model as miaco writes it, a normalizer that accepts every miaco version on disk, the direction vocabulary a record was written in, and the reading of its settlement (for the author, settled, open, done actions). No React, no file system, no network.
2. `@miadi/pde-ui`: React cards over `@miadi/pde-core`, styled by their own stylesheet over the host's tokens and the wheel's `--mw-*` tokens, so any host renders them.
3. `/pde/<uuid>` is drawn from `@miadi/pde-ui`. The page keeps only what belongs to Miadi: fetching, the back and ceremony links, folder artifacts, structural validation.

**Structural tension.** The reading of a decomposition lives in one page of one app, while the factory needs it wherever a decomposition appears: a mission, a milestone chain, an episode.

## S — Specification

### `@miadi/pde-core`

| export | what it does |
|---|---|
| `DecompositionResult`, `StoredDecomposition`, `AmbiguityFlag` (+ `owner`, `question`), `ActionItem` (+ `evidence`), `PdeSettlementRecord`, `SettledItem` | the shapes miaco writes, with the settle fields optional |
| `normalizeDecomposition(raw)` | every array defaults to `[]`, every direction present, confidences clamped to 0–1; never throws on an older record |
| `PDE_DIRECTION_ORDER` | `east, south, west, north`, the sunwise order the reading opens in |
| `decompositionVocabulary` | the vocabulary miaco sorts by, from `@medicine-wheel/ontology-core` `DIRECTION_VOCABULARIES.decomposition` (east Vision, south Analysis, west Validation, north Action), with miaco's question for each direction (`src/decompose.ts`, `DIRECTION_META`): "What is being asked?", "What needs to be learned?", "What needs reflection?", "What executes the cycle?" |
| `readSettlement(stored)` | `{ forAuthor, unsettled, settled, open, doneActions, openActions, counts, settledAt }`: author questions from the flags (falling back to the flag's text), flags no settle run has read, settled items from the record, done actions with their evidence |
| `readingCounts(stored)` | the numbers a list card shows: questions for the author, settled, actions done of total |

### `@miadi/pde-ui`

One stylesheet, `@miadi/pde-ui/styles.css`, classes prefixed `pde-`. Colours resolve from the host (`--card`, `--border`, `--foreground`, `--muted-foreground` as shadcn HSL triplets, with fallbacks to the Miadi palette) and the wheel (`--mw-east`, `--mw-south`, `--mw-west`, `--mw-north`, their `-ink` variants). `lucide-react` icons; `react` and `lucide-react` are peers.

| component | reads | shows |
|---|---|---|
| `DirectionWheel` | `directions`, vocabulary | the compass, north at the top, each direction a radio with its icon (`Sunrise`, `Flame`, `Waves`, `Snowflake`, the marks IAIP drew as emoji), name and item count; beside it the selected direction's question and items, each with its confidence and its implicit mark. Opens on EAST, where the reading starts. The arrow keys move to the direction drawn on that side (the first critic pass found sunwise arrows contradict the drawing), Home returns east |
| `AuthorQuestions` | `readSettlement` | the questions that are the person's, each with the flag it came from and the "awaiting a decision" glyph; when the host knows where answers go (the issue in the PDE's provenance), a row to it. Not gold: gold is only the link. Nothing when there are none |
| `PrimaryIntentCard` | `primary` | action, target, urgency, confidence meter |
| `SecondaryIntentsCard` | `secondary` | each intent, its implicit mark, its dependency, its confidence |
| `ContextCard` | `context` | files needed, tools required, the decomposition's own assumptions (a settled flag is not repeated here: it reads once, in `SettlementCard`) |
| `OutputsCard` | `outputs` | artifacts, updates, communications |
| `ActionStackCard` | `actionStack` | each action with its state glyph (`CircleCheck` done, `CircleDashed` open), its direction's colour, its dependency, the evidence of a done one |
| `SettlementCard` | `readSettlement` | the flags settled from evidence (answer and evidence) and those still open, with the runs; a done action's evidence reads in `ActionStackCard` only. A record never settled shows its flags and the command that settles them |
| `PdeReading` | `StoredDecomposition` | all of the above in the reading order: primary, questions for the author, wheel, intents and context and outputs, actions, settlement |

The Miadi signature holds (`skills/miadi-ui-signature`): every control an icon with a label, every state a glyph, a direction colour only where a direction is meant, contrast measured, 400 px without overflow.

### Directions: which reading, and where it is decided

The four directions are read in more than one way, and the readings disagree:

| source | west | north |
|---|---|---|
| `decomposition` vocabulary (miaco's prompt, IAIP, `@medicine-wheel/prompt-decomposition`) | Validation: testing, reflection, review | Action: implementation, execution, delivery |
| `rsis-focus` (ontology-core `DIRECTION_INFO`) | Implementation, creation, manifestation | Reflection, integration, wisdom |
| The Sunwise Law (`/etc/claude-code/CLAUDE.md`) | acts and closes, only on what EAST consented to | returns what was learned to the circle |

`@medicine-wheel/ontology-core` keeps every vocabulary named, with provenance `unattributed`, and records Wilson (2008, p. 70): dividing the circle into quadrants is okay; claiming one's own reading is the only right one undermines those who use the circle as a paradigm. Phase 1 therefore does three things and no more:

1. The reading shows each direction in the vocabulary the record was sorted by. Every miaco record so far was sorted by the `decomposition` vocabulary, so `/pde/<uuid>` labels west Validation and north Action, because that is what the items under them are.
2. The colours are the wheel's tokens, not IAIP's: east gold, south red, west the wheel's slate, north the wheel's white. The marks are lucide icons, not emoji, because they sit in controls.
3. The reading opens in the east and moves sunwise.

**D1 (Guillaume).** Whether miaco should sort by a Sunwise reading (east: what is asked and the current reality; south: what must be learned and grown; west: what acts and closes; north: what returns to the circle and is validated) is a change of what the engine is asked, and it re-reads every record after it. Proposed path: miaco records the vocabulary it sorted by in `meta.json` (`direction_vocabulary`), the reading follows the record, and a `sunwise` vocabulary is proposed to jgwill/medicine-wheel#113 with its provenance named. Nothing in Phase 1 depends on the answer.

### Foundations: what grounds each part of the reading

| part | packet | what it grounds |
|---|---|---|
| primary intent (action → target) | miadi-foundation://miaco-teaching-phenomenology-of-intentionality, miadi-foundation://miaco-teaching-speech-act-theory | directedness as an analogy (🔶, with the packet's ⟂ guard: a target field is not a mind); the primary intent as the act done in saying |
| implicit marks, ambiguity flags, questions for the author | miadi-foundation://miaco-teaching-pragmatics-and-implicature | an implicature is cancellable: the implicit mark and the author's question show the author where to say "no, not that" |
| the settle pass | miadi-foundation://miaco-teaching-hermeneutics | calibration re-reads the whole with what the parts found; settling re-reads the request with the files |
| action stack | miadi-foundation://miaco-teaching-speech-act-theory | direction of fit: an action makes the world match the words |
| strategies (`adversarial-consensus`) | miadi-foundation://miaco-teaching-theory-of-mind | the packet's guard: the strategy is not models reasoning about one another |

These citations belong in this spec and the package README. Product copy stays plain.

### Phase 2, specified here and built later

The service layer moves into `@miadi/pde-core` under a `./fs` subpath: `fs-store.ts` (roots: the repo `.pde/`, every episode `.pde/`, `PDE_ROOTS`, and since jgwill/Miadi#1150 the `.pde/` of each git worktree of a configured workspace, which `worktrees.ts` asks git for and which imports node built-ins only so that it moves unchanged), `tree-reader.ts`, `steers.ts`, and a `settlements.ts` reader for `settlements/*.json`. `lib/pde/*` re-exports from it until every importer moves. The list page's `DecompositionCard` moves into `@miadi/pde-ui` and shows `readingCounts`.

## E — Exportation

- `packages/pde-core`, `packages/pde-ui` as workspace packages, consumed by the app as `workspace:*`. D2 answered by Guillaume on 2026-11-22 ("yes publish"): both are on npm at 0.1.0.
- `app/pde/[uuid]/page.tsx` draws from `PdeReading`; `app/pde/layout.tsx` imports `@miadi/pde-ui/styles.css`.
- `rispecs/pde/STATUS.md` records each part as it lands.

## Acceptance

- `/pde/53973b5a-682b-43e5-8ed9-6a243289bb33` (jgwill/Miadi#1081's decomposition), after its settle run, shows the author's questions above the wheel, the wheel opened on east, and each settled flag once, with its evidence.
- A record written by miaco 0.14 (no settlement, no `owner`) renders without error and shows its flags as not yet settled.
- UI gate passes with shots at 1280 and 400; the critic rates nothing `breaks`.
