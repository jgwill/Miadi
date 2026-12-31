# @miadi/llmops: agent notes

`README.md` ships to npm and holds behaviour and configuration. This file holds what it may not:
issues, episodes, host paths and cross-repo pointers (`packages/AGENTS.md`, jgwill/Miadi#685).

## Relations

### Where each part comes from

**The package and its name** (jgwill/Miadi#824). Guillaume named it on 2026-10-19: "I did not like
the word tracing for a package, because it involved like prompt management systems. It involves other
parts of it." Its vocabulary is `miadi-foundation:tracing-provider-vocabulary/vocabulary.md` in
jgwill/Miadi.

**What 0.1.0 holds** (jgwill/Miadi#824).

- The status axis (fact, hypothesis, envisioned, fiction) comes from jgwill/Miadi#815.
- A delayed step's session reference comes from jgwill/Miadi#824 and Episode 297
  (miadi-chronicle://297).

**Addresses** (jgwill/Miadi#824). The app and the chronicle read the canonical form with the same
`parseTracingRef`, so an address an episode already holds keeps resolving. The `<prompt-name>.v<N>`
spelling of a mission is the `miadi-run` skill's (`skills/miadi-run` in
jgwill/miadi-orchestration-kit).

**Missions** (0.2.0, jgwill/Miadi#868).

**Prompt labels** (0.3.0, jgwill/Miadi#868). `creative-ready` is D4, decided as E2 of the factory's
next-step plan, 2026-10-26.

**The episode video prompt** (0.5.0, jgwill/Miadi#1016). It follows the pattern of the circles' memory
prompt `circle-memory-ask` (jgwill/Miadi#884).

**Keys on a host** (0.4.0, jgwill/Miadi#824, decided 2026-11-12).

- The keys are never kept in `/etc/miadi/miadi.env`. That file comes from the `miadi-config` deb,
  every user can read it, and its own header rules out secrets.
- `$MIADI_SRC/.env` is where the keys lived before 2026-11-12.
- `scripts/tracing-domain.sh`, at the repository root, reads the same file in the same order.

**Screenwalk questions** (0.5.1, jgwill/Miadi#1016, jgwill/Miadi#1072). The first nine types are the
questions of the first two runs (review 6 on 2026-11-19, screenwalk-2611200743-001 on 2026-11-20),
written from what each asked because those runs' own words were not kept. The app imports the module
in `app/screenwalks/[id]/page.tsx`.

**Prompts and traces for an agent** (0.9.0, jgwill/Miadi#1336; the `/u/` spelling of a prompt name in
0.9.1, jgwill/Miadi#1350, jgwill/Miadi#1206). Scope A, Guillaume, 2026-12-22. jgwill/Miadi#1206 holds
the rulings that followed the same day. The app serves it at `app/api/llmops/prompts/[...name]/route.ts`
and `app/api/llmops/traces/route.ts` through `lib/llmops-doors.ts`.

**Skills, the commons and the `/u/` names** (0.10.0, jgwill/Miadi#1206). The specification is
`rispecs/factory-skill-management/factory-skill-management.md`, and its section 10 says what is built and
what is not.

- The rulings of 2026-12-22 are on jgwill/Miadi#1206. Do not reopen them from here. Q8, the name of the
  factory's own scope, is not ruled, and nothing here reads or writes one.
- `src/skills/langfuse.ts` and the frontmatter rules of `src/skills/package.ts` come from jgwill/coaiajs
  `src/langfuse/skills.ts` (0.11.0, `0cc7e7b`). It is ported and not imported: coaiajs holds one global
  client and answers printed JSON, and this package reads three domains in one process.
- The app serves it at `app/api/llmops/skills`, `skill-proposals` and `workshop/skills`, through
  `lib/skill-doors.ts`. The ledger is `$MIADI_LLMOPS_DIR/skills.jsonl`, by default in `/srv/miadi/llmops`,
  which the daily backup of `/srv/miadi` covers. Another ledger knows nothing of what this one published:
  a preview server needs a folder of its own.
- `skills_publish` and `skills_admin` are held by name (`lib/identity.ts`, `firstHolderPermissions`):
  Guillaume first, then whoever a holder of `skills_admin` gives them to. An admin's `*` does not reach
  them.
- The first move was `guillaume/` in the Ceremonial domain, 26 prompts and 36 versions, on 2026-12-30.
  Its ledger is in `.scratch/t8-llmops-rest-coaiajs-261230.md` on gaia. `guillaume/mia/tests/` stayed: it
  holds the proof of 0.9.0.
- `langfuse.observation.skills_available` is the provider's own attribute for a skill link. Its observation
  list returns no such field, so the read-back uses the `miadi_skill_*` metadata.

**Decision instances** (0.6.0, jgwill/Miadi#1147): its own section below.

**A session's trace** (0.8.0, jgwill/Miadi#1291).

### Not in the package yet (jgwill/Miadi#824, jgwill/Miadi#769)

- **Ceremonial prompts around the Author's Desk, Creative prompts from its surface** (Q4, answered
  by Guillaume on 2026-10-20). No prompt is moved; since 0.3.0 a Ceremonial prompt the desk may use
  carries `creative-ready`. The story, writing and creative prompts of the Ceremonial domain surround
  the desk. The author writes fiction at its center, and that writing makes prompts in the Creative
  domain. The desk is built in Episode 560 (miadi-chronicle://560); jgwill/Miadi#769 holds the design
  and what is open.
- **The wheel direction of each circle and artefact kind** (Q1 of the vocabulary).
- **The wheel seat for judgments**, jgwill/medicine-wheel#161.
- **Moving the app's doors** from `@miadi/tracing` to `@miadi/llmops`. Until then the :3335 open
  and resolve doors read addresses through `@miadi/inquiry-weave`, which does not read `miadi-score:`.
- **Short forms for sessions and datasets.** Not chosen.

### Decision instances (0.6.0, jgwill/Miadi#1147)

`src/decisions.ts` and the decision section of `src/vocabulary.ts` serve the first four action steps
of jgwill/Miadi#1147. The fifth, a first decision model for a session's completion phase, is not in
this package. It waits for the circle of Episode 583 (miadi-chronicle://583) to settle where it lives.

**The shape read is rispec 85 (DMDF) at 0.3**: jgwill/smcraft, branch `rispec/85-dmdf-decision-model`,
head `d13bf509`, PR jgwill/smcraft#33 (open on 2026-12-01), sections "The decision instance" and
"Reviewing a decision". Read it with
`git -C /workspace/repos/jgwill/smcraft show origin/rispec/85-dmdf-decision-model:rispecs/85-dmdf-decision-model.spec.md`.

**The replay and this view read the same instance.** `replayLedger` and `readLedger`
(`bridge-protocol/src/decision/ledger.ts` on that branch) and `readDecisionLines` here agree on:

- a line's number: from 1, over the lines a caller hands over, with `null` for a line left out;
- a run: `kind: "decision"`, named by its `id`;
- the key of a line that names its run: `rulings.key`, default `decision_id`;
- an older line: read through the document's `rulings.record` map, a dot-separated path for each
  value, answer part, outcome, the version and the ruling's fields;
- a withdrawal: it withdraws the ruling it names by `withdrawn_ruling_at`, else the last one standing
  on that run (for that decision, when it names one), and one that finds none is reported;
- the names `line`, `id`, `version`, `by`, `words`, `standing`.

This package does not import smcraft. What it does not do, and the replay does: run a table again,
and say whether a ruling can stand (that needs the document).

**What rispec 85 at 0.3 names without fixing a key, and what this reader accepts** (this package's
reading, to be aligned when the protocol's part of 0.3 is written):

| Part | Rispec 85 says | Read here |
|------|----------------|-----------|
| inputs | "the sha256 of the whole value and its length, and `kept: "prefix"`" | `inputs: { <name>: { sha256, length, kept? } }`, or a list of `{ name, sha256, length, kept? }` |
| scorer | "The model, the questions' version and the option order sent" | `scorer: { model, requested_model, questions_version, option_order }` |
| route | "The table's outcome, its route, the rule and the categories that routed it" | `route: { outcome, route, rule, categories }` |
| ruling | "its `categories` and ... `authorized_by`" | `categories`, `authorized_by` on the ruling line |
| outcome of the act | "written when known, by whom" | `kind: "outcome"`, `decision_id`, `outcome`, `by` |
| review | "`upheld`, `superseded` ... or `reversed` ..., with who reviewed and their words" | `kind: "review"`, `decision_id`, `outcome`, `reviewed_by` (else `decided_by`, `by`), `words` |
| annotation | "anchored to one of its parts, with who wrote it and when" | `kind: "annotation"`, `decision_id`, `part` (else `anchor`), `by`, `words` |

**The address.** jgwill/Miadi#1147 writes `miadi-tracing://engineering/decision/<instance id>`. The
grammar's word for the domain is `eng` (`TRACING_DOMAINS` in `@miadi/episodic-memory-schema`), so
`formatDecisionAddress` writes `miadi-tracing:eng/decision/<id>` and `parseDecisionAddress` reads both.
Since `@miadi/episodic-memory-schema` 0.20.0, `decision` is in `TRACING_RESOURCES`: `parseTracingRef`,
`@miadi/inquiry-weave` (0.19.3), `@miadi/reference-ui` and the :3335 doors read the canonical form.
All 3,938 instance ids of 2026-12-01 are valid ids of that grammar. `engineering` stays a spelling
only `parseDecisionAddress` reads.

**The trace is sent one instance at a time** (0.7.0). `sendDecisionTrace` hands `decisionInstanceTrace`'s
value to `LangfuseWriter.writeTrace` (`@miadi/tracing-langfuse` 0.4.0): one request for the trace and its
observations, then one per score. The trace is tagged `decision:<instance id>` (`decisionTraceTag` in
`@miadi/tracing` 0.2.0), and `createTracingService`'s `describe` and `uiUrl` find it by that tag, so the
open door (`app/chronicle/lib/artefactRef.ts`) sends a signed-in reader to the trace's page. A decision
never sent answers null there. First sent on 2026-12-01: `isd-20261125204953853`, read back as four
observations and one score. The provider's v2 score list answers 410 on that server, so the read-back
uses the v3 list.

**The sixteen ledgers of `~/.miadi/decisions` on gaia**, measured on 2026-12-01 with
`node dist/cli.js decisions --summary`. Every instance of every ledger lacks the document's sha256 and
a route's name, and no ledger holds a review line. "Lacks" lists the rest. Every instance has an id,
a time and its lines.

| Ledger | Lines | Instances | Shape | Read beyond id, time and lines | Lacks against 0.3 |
|--------|-------|-----------|-------|--------------------------------|-------------------|
| `advance-gate` | 2 | 1 | runner | scorer, `band` as the outcome, 1 ruling (`verdict`). With its model's record map: the version, 4 inputs, 7 answers, the ruled outcome | definition name and version, inputs, answers |
| `chart-entry-check` | 17 | 16 | runner, 16 ids from position | answers, the seat in `by` | definition name and version, inputs, scorer, the outcome. Its 1 ruling names no run and is on no instance |
| `draft-judge` | 4 | 4 | runner | scorer, `by`, `target_session` | definition name and version, inputs, answers, the outcome |
| `episode-birth` | 1 | 1 | runner | scorer, `band`, the document's file name | definition name and version, inputs, answers |
| `inventory-at-exit` | 346 | 260 | runner | the session on 260, the scorer on 130, `rule`. 86 `reading` lines are listed and not read | definition name and version, inputs, answers, the outcome, the scorer on 130 |
| `issue-decision` | 119 | 56 | dmdf-0.2 | definition name and version, inputs (hashed from what the line kept), answers, `band` and `rule`, 55 outcomes, 1 ruling, the seat in `by`. 7 `seat_answer` lines are listed and not read | recorded input hashes and lengths |
| `j4-creative-ready` | 1 | 1 | runner, id from position | the requested model, the seat in `by` | definition name and version, inputs, scorer, answers, the outcome |
| `lane-check` | 431 | 431 | runner | scorer (`decider`), `band`, the session on 431 | definition name and version, inputs, answers |
| `mia-return` | 96 | 85 | runner (`kind: "mia-return"`) | scorer, answers, the draft's recorded hash, 11 rulings (`verdict`) | definition name and version, the input's length, the outcome |
| `plan-read` | 12 | 12 | runner, 12 ids from position | scorer, the plan's recorded hash | definition name and version, the input's length, answers (kept under `readings`), the outcome |
| `proposal-score` | 2601 | 2399 | runner | scorer, `band`, the facts' recorded hash on 1880, 9 rulings (`verdict`) | definition name and version, inputs on 519 and their length on 1880, answers. 193 `call` lines name no run |
| `read-gate` | 428 | 425 | runner | scorer, 3 rulings (`verdict`) | definition name and version, inputs, answers, the outcome |
| `team-route` | 62 | 62 | runner | scorer, `band` | definition name and version, inputs, answers |
| `ui-gate` | 125 | 125 | runner, 23 ids from position | the session on 100 | definition name and version, inputs, scorer, answers, the outcome |
| `wake-classify` | 6 | 6 | runner | scorer, the session on 6 | definition name and version, inputs, answers, the outcome |
| `worker-choice` | 61 | 54 | runner, 7 ids from position | scorer, 7 rulings (`verdict`) | definition name and version, inputs, answers, the outcome |

**Fixtures.** `test/fixtures/decisions/*.jsonl` are lines copied from those ledgers on 2026-12-01.
Every input text, every person's words and every email were replaced before they were written. Do
not copy a ledger line into a fixture without doing the same.
