# Sessiondata Evidence Ledger

Implementation issue: `jgwill/Miadi#456`  
Workspace parent: `miadisabelle/workspace#56`

This ledger names the evidence used to reverse-engineer the Episode 099 review loop. It is not required for implementation, but it lets future agents trace each specification choice.

## Primary Salix Context

| Evidence | Path | What it contributes |
|---|---|---|
| Salix Episode 099 note | `/home/gmusic/.miadi/sessions/ep099.md` | Branch genealogy, session IDs, pane names, William's instruction that webhook processing is central to future `miadi-agent` |
| Original ep099 Hermes session | `/src/_sessiondata/20260628_134532_fce104/` | First referenced session in the branch chain |
| ep099a branch | `/src/_sessiondata/20260628_152657_e037c8/` | Branch that introduced Episode 089/099 setup |
| ep099b Jerry branch | `/src/_sessiondata/20260628_153618_dbcec0/` | Jerry-facing branch with Claude plan trace metadata |
| ep099c JGI branch | `/src/_sessiondata/20260628_160502_eb3aaf/` | Companion branch for William/JGI context |
| ep099c Telegram resume | `/src/_sessiondata/20260630_120311_ed6d03/` | Telegram-driven context preparation session |
| ep099c follow-up branch | `/src/_sessiondata/20260630_124919_3ca599/` | Branch where William asked Salix to prepare Jerry-facing next steps and metadata |

## Plan Session Evidence

| Evidence | Path | What it contributes |
|---|---|---|
| Claude plan session | `/src/_sessiondata/9b575026-6bfc-41f9-8922-947ac8f8923b/` | Source session and trace ID for the plan review loop |
| Original plan | `/src/_sessiondata/9b575026-6bfc-41f9-8922-947ac8f8923b/plans/session_9b575026-6bfc-41f9-8922-947ac8f8923b_2606282336.md` | Lane A plan: composition -> events -> Miette perspective -> Assembly Voice request |
| Revised plan | `/src/_sessiondata/9b575026-6bfc-41f9-8922-947ac8f8923b/proposed/jerry-approved-this-plan-effervescent-reddy.md` | Lane B plan: audio review, revision/approval return, execution gate |
| Revision brief | `/src/_sessiondata/9b575026-6bfc-41f9-8922-947ac8f8923b/proposed/REVISION_BRIEF_plan_review_loop.md` | Explicit requirements for plan modification before execution |
| Revised Miette perspective | `/src/_sessiondata/9b575026-6bfc-41f9-8922-947ac8f8923b/plans/miette_perspective.md` | Narrative confirmation of the two-gate architecture and return-home loop |

## Chronicle and Event Evidence

| Evidence | Path | What it contributes |
|---|---|---|
| Episode 099 composition | `/home/mia/workspace/chronicles/miadi/miadi-chronicle/_ilex/ep099-rel2-ep075-pers-relationelle-and-event-driven-rel2-ep090/composition.json` | 1 clip, 2 transcriptions, relation to ep075/ep089/ep090 and field development DX |
| Episode 090 composition | `/home/mia/workspace/chronicles/miadi/miadi-chronicle/_ilex/ep090-networking-ceremony/composition.json` | Precedent for networking ceremony, 4 clips, 7 texts, 3 images |
| Episode 099 sample events | `/home/gmusic/miadi-chronicle/episode-099b/sample-events.json` | 22 observed sample events: Lane A event names and counts |

## Observed Event Counts

The existing sample file contains 22 events:

| Event type | Count |
|---|---:|
| `miadi.composition.manifest.observed` | 2 |
| `miadi.composition.clip.added` | 5 |
| `miadi.composition.transcription.added` | 9 |
| `miadi.composition.image.added` | 3 |
| `miadi.plan.ready_for_review` | 1 |
| `miadi.miette.perspective.ready` | 1 |
| `miadi.assembly.audio_notification.requested` | 1 |

This pack preserves those event names and adds the review-return lane.

## QMD Grounding

QMD was queried over `miadi-md`, `miadi-chronicles`, and workspace rispecs. The closest matches were:

| QMD hit | Meaning for this pack |
|---|---|
| `miadi-md/plan-to-episode-pipeline/plan-to-episode-pipeline-spec.md` | Existing one-way plan -> Miette -> episode/audio lineage |
| `miadi-md/miadi-code/miadi-agent/spec.md` | Runtime parity and Hermes-backed `miadi-agent` boundary |
| `miadi-md/miadi-code/miadi-agent/a2a/spec.md` | Delegation and session continuity surface |
| `miadi-md/github-hooks/migration.md` | History of `miette_perspective.md` as an unfinished beloved artifact |
| `miadi-md/tide-runtime/deep-dive-review/04-miadi-code-parity-matrix.md` | Parity framing for Miadi-Code to Miadi-Agent migration |

## Live Pane Check

No current tmux pane matching `herdr`, `William-come-here`, `ep099-plan`, `miette`, or `plan` was visible during this pass. The saved files above are therefore the authority for this pack.

## Evidence-to-Spec Decisions

| Decision | Evidence |
|---|---|
| Add Lane B events | Revision brief and revised Miette perspective |
| Keep `source_session_id`, `trace_id`, and `plan_pane_id` on review events | Revision brief and revised Miette perspective |
| Treat plan approval as non-executing | Revised Miette perspective, "The Two Gates" |
| Treat webhook processing as `miadi-agent` future work | `/home/gmusic/.miadi/sessions/ep099.md` |
| Preserve Lane A event names | `/home/gmusic/miadi-chronicle/episode-099b/sample-events.json` |
