# Receipt: Claude Code by default, Jev chooses the model (jgwill/Miadi#943)

Mission run_request:908e58dc-7fa9-4933-b836-5805c7e97fe2.

## Model names

`model-names.txt`: every name answered a real prompt on gaia with Claude Code 2.1.319, and `modelUsage` named the model that answered. An unknown name failed with exit 1. `--bare` answered "Not logged in" with `~/.claude` present, so a config directory does not prove a sign-in.

## Real Jev, no launch

`jev-dry-run.jsonl`: `routeModel` against jev-ai.pro, all four task types at both criticalities. 8 of 8 decided by Jev at 0.96 to 1, 239 to 736 ms, 0 credits. Before the fit notes, with the notes saying only what each model is, 4 of 4 answered below the 0.8 floor (0.37, 0.74, 0.54, 0.47) and every launch would have fallen back.

## Real launch

`launch-receipts.jsonl`: sessions through `deliverFile` with the production launcher `claudeyolochronicle`, Remote Control on, a temporary factory folder and the real tmux server. Each answered, and each session was closed by its exact name afterwards.

| source | launch line | process | transcript | code |
|---|---|---|---|---|
| jev (implementation, normal, confidence 1) | `--model sonnet` | `claude ... --model sonnet --remote-control ...` | claude-sonnet-5-5 | first review tip |
| request | `--model haiku` | `claude ... --model haiku --remote-control ...` | claude-haiku-5-5 | first review tip |
| jev (implementation, normal, confidence 1) | `--model sonnet` | not read | claude-sonnet-5-5, read by the connector's own `firstModelInTranscript` | merged with #944, review fixes in |

An interactive session launched with `--model not-a-model` took the brief and answered once with Claude Code's own line, "There's an issue with the selected model (not-a-model)", recorded as `<synthetic>`. It then sat idle. The transcript named no model, so `mission_status` reads `observed: null`, and after five minutes its note says to read the pane.

## The independent review

An independent reader checked the first tip. Its predictions against mine are in `EXPECTATION.md` and below.

| code | what it found | what happened |
|---|---|---|
| R1 | the reviewed tip was not what lands | merged with #944, then both suites rerun |
| R1 | a person's default skipped the sign-in check | fixed in `resolveProvider` |
| R2 | a work proposal forced Claude over a person's default | a proposal now resolves as a run does |
| R3, R6 | the runner waited up to 120 s before its ledger line, and a null `observed` was final | the runner no longer waits; `mission_status` reads the transcript when asked |
| R4 | a mixed release lost the model with no word | `mission_status` notes a receipt with no flag, and the transcript shows the mismatch |
| R5 | nothing failed closed once a request was recorded | a run with no Claude Code fails with no brief and can be run again |
| R7 | `claudeModels` did not narrow what Jev was offered | a list now wins over Claude Code's own setting |
| R8 | a model on a work proposal was dropped | `propose_work` and its revision take it |
| R9 | "asked once" was false after a failed write | the answer stays with the failure |
| R10 | a reading import was not routed | it resolves and is routed |
| R11 | tests that could not fail, and missing paths | removed or replaced; Jev failures, Claude gone, rerun and lock now run through the door |
| R13, R15, R16 | a stale comment, an internal mark in a brief's words, small corrections | fixed; Jev's wait is 8 s, not 15 |

Left as they are:
- R12: most runs that fill no `task_type` move from Opus to Sonnet. The request asked Jev to choose, and the README says so.
- R14: a requester below the write tier reads their own `model_routing` through `get_run_result` but not `model` in `mission_status`. It is their own record.
- The connector test's ledger line is typed by hand. The runner test holds the runner to the same shape.
- A refused model gets no fallback, only the five-minute note, and a reader has to ask to see it.
- `firstModelInTranscript` has no time guard. A launched session's id is its own, and the runner waits for a fresh record, so this holds with Remote Control on. A stale record on a reused tmux name with Remote Control off could give a false match.
- A purged transcript reads as a session that has not answered.

The reader's second pass, on the merged tree, found no blocker. Its R17 (a rerun reusing an `existing_session` answer launched with no model) and R18 (a provider on a work proposal's revision was dropped) are fixed.

Mine against the reader's: E1, E2, E3 and E5 held. E4 did not: the lock across the Jev call is correct. E6 was not tested. I predicted none of R1, R2, R5 to R11.

## Production

Released 2026-11-06 from main at 477398cd, after #944 (dcc77bb6).

- Runner 0.1.5, installed globally at `/usr/bin/miadi-factory-runner`. Connector 0.1.29: `/health` local and public answers `0.1.29`. The tarball's `dist/version.js` says 0.1.29, its ranges are real versions, a clean install loads, and `verify-published-deps.mjs` found 61 packages clean.
- `provider_capabilities` through the local door: `explicit_only` is codex, pi, copilot; Claude Code is installed with sign-in evidence; `router` is reachable; `claude_models.configured` is opus.
- `mission_model_preflight` on this mission with `consult_jev`: Jev chose `claude:sonnet` for implementation at confidence 1, 609 ms, 0 credits, among the four Claude Code models.
- :3335 build `UnwTMUMZUenzUO-j_vmL3` from 477398cd, with no dependency bump: 200 on `/`, `/admin`, `/missions`, `/api/health`, and on the public front. The 27 `@medicine-wheel` patches behind their ranges are left to the 05:30 sweep.
- The admin fix (#946) in that build: `.mia/admin-menu-946/walk.jsonl` opens the person actions menu and presses nothing in it. No screenshots are kept: they show people's emails and an account code.

## Not shown

A launch through a person's real approval. Only a person approves, and the proof has to be a request made after the release: requests already pending carry no routing mark, launch as they were approved, and show no `model` in `mission_status`.
