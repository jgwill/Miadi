# Next steps: order, dependencies, foundations, and the sessions to start

Written 2026-11-23 by Mia (Claude Fable 5.2, eury, session `c5fd34e5-a5f4-44d8-a46a-5e346d3dc9c9`) for the actions "Order the steps with what each depends on" and "Prepare the start lines and prompts for the Code Mode sessions on mia@gaia". Nothing here is started. Guillaume starts each session.

## Steps

| step | what | depends on | issue | spec and drawings | foundations its prompt cites | Code Mode seat on mia@gaia |
|---|---|---|---|---|---|---|
| P1 | The people speak first: Guillaume answers the two questions of this decomposition, the follow-up reaches Jerry, and Jerry's assignment to the clip issues is said yes or no | nothing | miadisabelle/mightyeagle#31, miadisabelle/mightyeagle#32 | none | `ritual-design-indigenous-research-paradigms`, `reciprocal-session-sharing-and-steering` | no |
| P2 | What exists is landed: jgwill/Miadi#1086 and jgwill/Miadi#1088 reviewed and merged, `/a/src/Miadi` pulled on gaia, the RISE text synced to each host | Guillaume's review | jgwill/Miadi#1086, jgwill/Miadi#1088, miadisabelle/mightyeagle#29 | `rispecs/session-hooks-interpretation/`, the three below | `software-supply-chain-and-release-engineering` | no |
| P3 | Foundations prepared: a packet on model-driven engineering; a source row for indirect speech acts; a decision on a framing packet | nothing | miadisabelle/mightyeagle#28, miadisabelle/mightyeagle#32 | none | `deep-research-foundations` method; `miaco-teaching-speech-act-theory` | no (research, a Fable seat on eury) |
| P4 | The doors that hold a decomposition as a ceremony in a talking circle, and miaco's step | D1 to D4 of spec 07, the circle named (P1) | miadisabelle/mightyeagle#27, jgwill/Miadi#1087, jgwill/mia-code#100 | `rispecs/pde/07-pde-ceremony-in-circle.rispec.md`, `pde-ceremony-in-circle.erdf.json` | `ritual-design-indigenous-research-paradigms`, `annotation-as-coordination`, `delegation-and-adjustable-autonomy`, `bounded-contexts-and-integration-contracts`, `miaco-teaching-pragmatics-and-implicature` | yes, T8 |
| P5 | A specification bound to its system of drawings: the RISE text, then the loom, then three topics | P3 (the packet), D1 and D2 of the binding spec, Q3 of jgwill/smcraft#32 | miadisabelle/mightyeagle#28, jgwill/llms-txt#48, jgwill/smcraft#35 | `rispecs/spec-system-binding/` (spec, kin, ERD) | `bounded-contexts-and-integration-contracts`, `knowledge-organization-archives-and-provenance`, `annotation-as-coordination`, `agent-harness-and-controlled-language` | yes, T8 |
| P6 | `miadi-hooks-interpret` names each session's account, relations and episodes | jgwill/Miadi#1086 reviewed; Q4 asked of each account's owner | miadisabelle/mightyeagle#30, jgwill/Miadi#1085 | `rispecs/session-hooks-interpretation/` (spec, kin, system, ERD, machine, scenario) | `reciprocal-session-sharing-and-steering`, `knowledge-organization-archives-and-provenance`, `resource-addressing-and-terminal-hypermedia` | yes, T1 |
| P7 | The clips with Mietta: the variation of 2D chosen and made, then 2A, 2B, 2F | Guillaume's word for a paid generation, the webhook registered, a voice for shot C | miadisabelle/mightyeagle#31, miadisabelle/mightyeagle#32 | `rispecs/media-generation/03-…spec.md`, `…workspace.json`, `scripts/media-generation/clip-prompt.mjs` | the five `miaco-teaching-*` packets, `production-script-and-take-records` | no (T6 production, with the people who make the film) |
| P8 | The levels of the Factory's refactoring are named from what P4 to P6 found | P4, P5, P6 | none yet | none yet | `multi-agent-systems-and-software-orchestration`, `bounded-contexts-and-integration-contracts` | later |

P4 comes first among the seats: once a decomposition can be held in a circle, the decisions of P5, P6 and P7 have a place to be asked and answered.

## Start lines (mia@gaia, `@miadi/chronicle-tui` 0.27.1 is installed there)

Until jgwill/Miadi#1088 is merged and `/a/src/Miadi` pulled, `mctcode` does not exist on gaia. The long form works today. Replace `<yyMMddHHmm>` with the minute.

```bash
# P4, the ceremony doors
mct new -d --no-remote --env CLAUDE_CODE_EXPERIMENTAL_CODE_MODE=1 --model claude-fable-5-2 --cwd /a/src/Miadi \
  T8 t8-pde-ceremony-in-circle-<yyMMddHHmm> \
  "Read miadisabelle/mightyeagle#27 whole with gh. Then git fetch and read rispecs/pde/07-pde-ceremony-in-circle.rispec.md and its ERD on origin/spec/pde-ceremony-spec-binding-mietta-clips. Load dispatch-discipline and run its survey. Say what you found and what you would build first, then wait for Guillaume."

# P5, spec and system binding
mct new -d --no-remote --env CLAUDE_CODE_EXPERIMENTAL_CODE_MODE=1 --model claude-fable-5-2 --cwd /a/src/Miadi \
  T8 t8-spec-system-binding-<yyMMddHHmm> \
  "Read miadisabelle/mightyeagle#28 whole with gh. Then git fetch and read rispecs/spec-system-binding/ on origin/spec/pde-ceremony-spec-binding-mietta-clips, jgwill/llms-txt#48 and jgwill/smcraft#35. Load dispatch-discipline and run its survey. Say which repository you would change first and why, then wait for Guillaume."

# P6, session interpretation
mct new -d --no-remote --env CLAUDE_CODE_EXPERIMENTAL_CODE_MODE=1 --model claude-fable-5-2 --cwd /a/src/Miadi \
  T1 t1-session-hooks-interpretation-<yyMMddHHmm> \
  "Read miadisabelle/mightyeagle#30 and jgwill/Miadi#1085 whole with gh. Then git fetch and read rispecs/session-hooks-interpretation/ on origin/spec/1085-session-hooks-interpretation. Load dispatch-discipline and run its survey. Say which change you would build first, then wait for Guillaume."
```

After the merge, each is one word: `mctcode --cwd /a/src/Miadi T8 <session> "<the same primer>"`, and `mctcodedraft` opens a draft with `mctgo --code T` typed.

## A child decomposition for each seat

Each seat decomposes its own issue under this root, on the host where it works:

```bash
miaco decompose run -P <its prompt> -e claude -m claude-fable-5-2 --settle \
  --parent 1df1d471-604f-4253-bcd2-46ace4d8e19e --child-kind issue -w <its vessel>
```

The root's folder is on eury, in miadisabelle/mightyeagle, and on jgwill/Miadi's branch `spec/pde-ceremony-spec-binding-mietta-clips`. A seat on gaia reaches it after `git fetch`.

Not verified: a child decomposed on gaia under a parent whose engine session lives on eury. jgwill/mia-code#98 is open on exactly that (a nested decomposition whose parent's session is gone). If it fails, the seat decomposes its issue as a root and names this root's uuid with `--meta`.
