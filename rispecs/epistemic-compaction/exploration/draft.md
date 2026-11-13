# Epistemic compaction: draft exploration

Draft. Read against jgwill/Miadi `3582b45` and jgwill/mia-code `6bd22d0`, pack `rispecs/miaco/epistemological-compaction/` (proposed, read 2026-10-15). Nothing here is implemented.

The pack's terminology ledger records three names: "epistemological compaction" (#272, Episode 558), "epistemic compaction" (this folder and the prompt), and "epistemic compression" (Guillaume's word in the ledger). This draft uses the prompt's name.

## Findings

### F1 · The three layers match
The prompt's human abstract, machine handoff and terminology ledger are the pack's three layers (pack 02 §S1). The pack adds that each layer serves a different reader.

### F2 · Readiness matches, with a scoring rule
The prompt's five questions are the pack's five dimensions: claims, evidence, decisions, uncertainty, continuation. Each scores 0 to 2. Compaction is allowed when every score is at least 1 and continuation is 2 (pack 01 §S2). The prompt gives yes or no only.

### F3 · The eleven record types match
The prompt's eleven types are the eleven event types of #272. The pack maps each to a section of the handoff (pack 01 §S3). A definition goes to the ledger. A contradiction becomes a claim with status `contested`.

### F4 · The checksum matches, with two differences
The pack's readers A (sources) and B (capsule), plus a scorer session, match the prompt's generator and evaluator. Two differences: reader B does not get the human abstract, and the verdict is computed by code. Pass needs no broken or added answers and at least 0.8 of questions kept. The 0.8 is a first value (pack 02 §S6).

### F5 · Authorship is a rule
The reader is never the author (pack law L3). At least a third of the checksum questions come from a session that did not write the capsule (pack 02 §S5). The prompt does not state this.

### F6 · The prompt has no attribution
Every pack record carries a story level: `verbatim`, `retold`, `experience` or `system`. Actions name an actor (`by`). Verbatim lines carry a time (`at`). Memory counts an item as answered only when a person's words are among its sources (`commands/memory.ts:226`, pack 00 §R). The prompt's schemas hold no person attribution.

### F7 · Two boundary vocabularies
The prompt's `epistemic_boundary_type` and the pack's boundary kinds name the same moments differently. `subquestion_resolved` is `question-answered`. `agent_handoff` is `handover`. `phase_shift` is `phase-ended`. Two prompt kinds have no pack kind: `decision_finalized` and `contradiction_isolated`. Two pack kinds have no prompt kind: `search-ended` and `scale-changed`. The prompt's Step 2 lists "search phase completes", which its own enum omits.

### F8 · Claim statuses differ
Prompt: `provisional`, `verified`, `contested`, `rejected`. Pack: `established`, `provisional`, `contested`, `assumed`. The pack keeps rejected material in its own `rejected_statements` list.

### F9 · Circulation and refusal have no pack field
The prompt's `restricted_circulation` and `refusal_boundary` have no counterpart. The pack's `restrictions` holds `what`, `applies_to`, `set_by` and `story`. The pack does not claim Wilson's first level, sacred stories (pack 01 §S4).

### F10 · The ledger is a different artifact
The prompt's ledger is JSON. It covers every term the agents use and carries `decompression_instructions`, governance and revision history. The pack's ledger is a six-column table of terms this cycle settled or changed (pack 02 §S4). The pack has no decompression field.

### F11 · The prompt's JSON schemas would be a second schema
Episode 558 owns the checkpoint schema (pack law L6). Neither JSON file is tracked in Miadi or mia-code. The phrase "Studio panel" occurs in Miadi only in a UI docstring of a tide-runtime TUI file.

### F12 · The factory reads a payload no producer writes
Miadi's `app/api/pde/milestone-chain/route.ts` accepts `miaco compact handoff --json` output. `lib/pde-types.ts` types it as `miaco.compaction-handoff/1`, and `lib/milestone-compaction.ts` checks the turn records. I found no `compact` command in mia-code's TypeScript. Pack 00 §E says packs 01 to 03 have no implementation yet.

### F13 · Step 1's raw archive does not exist yet
miaco keeps the engine's `session_id`, not the raw trace (pack 00 §R). The nearest proposal is `events.jsonl` in the decomposition-events pack.

### F14 · The 70-agent case has no design
Pack 01 §S3 names one decomposer: the session that lived the cycle. The pack does not describe a multi-agent cycle.

### F15 · The prompt's citations point to nothing
The bracketed numbers `[1]` to `[15]` in the prompt have no list behind them. I could not check the claims they support.

## Decisions I would take

### D1 · Compact at boundaries a person confirms, not on tokens
A signal is a proposal, never a compaction (pack 01 §S1). Coordinator agents may propose a boundary. A person or seat asks for the checkpoint.

### D2 · Agents write records, not checkpoints
Each agent appends records with `story`, `by` and `at` to one append-only file in the vessel. The decomposition-events pack's `events.jsonl` fits this role once it exists.

### D3 · One milestone, many leaves
The 70 agents form one milestone. Each open item and each `next_action` is a leaf with an issue child (pack 04 §S1). The milestone's description is the newest checkpoint's abstract.

### D4 · One author per checkpoint
One resumed session writes the three layers. Readers A and B and the scorer are separate sessions.

### D5 · Resume only from a passing checkpoint
`miaco resume` refuses a `repair` verdict unless `--unvalidated` is given (pack 03 §S3).

### D6 · Restate before retrieving
The new session writes its restatement first and names what it cannot reconstruct. Every retrieval comes after that and is recorded.

### D7 · New version, never an edit
A recompaction writes a new folder with `supersedes`, a `delta` block and new checksum questions. The old folder stays as it is (pack law L1).

## Risks

### R1 · One author overloads
The decomposer reads every file of the cycle (pack 01 §S3). The output of seventy agents may not fit one session's read. D3 is the mitigation.

### R2 · Story levels drift
Agents may record a person's words as `retold`, or miss them. The pack asks memory for each decision's verbatim words (MQ3), which costs one question per decision.

### R3 · A pass is a sample
Review 5009e90a, as pack 02 quotes it, says the checksum samples the checkpoint. A pass shows those questions were answered, not that nothing was lost. The name "semantic checksum" invites more trust than that supports.

### R4 · The threshold is uncalibrated
The 0.8 threshold needs calibration against real resumption failures, as #272 asks.

## Questions

### Q1 · Which name?
"Epistemic compaction" (this folder and the prompt), "epistemological compaction" (#272 and Episode 558), or "epistemic compression" (Guillaume's word in the ledger). The ledger leaves it open. The story's title and vocabulary follow from the answer.

### Q2 · Where does the spec live?
Recommendation: the spec stays in mia-code, where the pack lives, and this folder holds the Miadi exploration with links to it. That also settles the kin file and roadmap row that `rispecs/AGENTS.md` requires for a topic folder.

## Actions

### A1 · Commit and push this draft
Pushed to `claude/epistemic-compaction-workflow-2lexgt`. The kin file and roadmap row wait on Q2.
