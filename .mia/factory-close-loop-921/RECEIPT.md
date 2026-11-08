# Receipt: the factory closed loop, observe, steer, return results

Mission `run_request:d037a90f-a887-4ed9-a481-03826d187fa1` (jgwill/Miadi#921 with #909), session `session:689213d4-9357-4a46-9f49-54de63e9576a`, tmux `miadi-factory-result-steer-close-loop-261103` pane `%147`, gaia, 2026-11-04.

## What shipped

| | |
|---|---|
| PRs | jgwill/Miadi#922 (merge 04bcef09), jgwill/Miadi#923 (merge 5ea787c4) |
| package | `@miadi/connector` 0.1.16 and 0.1.17 published to npm |
| production | `miadi-connector.service` on gaia restarted on 0.1.17; `https://mcp.sanctuaireagentique.com/health` answers `{"ok":true,"version":"0.1.17"}`; `get_capabilities.steering` is `{"tool":"registered","transport":"operational"}` |
| tests | `cd packages/connector && npm test`: 184 pass, 0 fail (144 before) |
| review | one independent reviewer, two passes: R1 blocker and R2 to R7 fixed in 632a1240, R14 to R16 fixed in 8fc7c408. F1 and F2 were found by the production read and fixed in 0.1.17 |

## What changed in behaviour

- `bin.ts` never gave the service a steering surface. Every steer answered `unavailable`, and every bound session read `live: absent`. The host tmux adapter is now wired in, and every tmux address is exact (`=name:w.p`).
- `mission_status` binds a run to the session that took its brief, using the factory runner's `delivered.jsonl`, and checks that binding against Miadi's session registry. `session:<uuid>` resolves to the mission delivered to that session (`factory_bound`).
- The agent's `propose_session_completion` naming the mission is its result. `mission_status` and `get_run_result` return it by the mission id, with outputs checked, tests, blockers, the completion decision, `pending_human_gates` and `mission_stage`. A result is verified only when it comes from a bound session and was submitted with the write tier.
- A steer goes to the receipt's pane only. It refuses text at the prompt or a prompt it cannot read. Only a typed steer uses an attempt, and a transport that is down records nothing.

## Before and after, from the production connector

`mission_status run_request:f67fe890-0b74-42cc-a3ee-d6a678b62dac`

- 0.1.15: `stage: dispatching`, one session `brief_target miadi-review-enrichment-audit-261103 live: absent`, `running: no_evidence`, no result.
- 0.1.17: `mission_stage: result_submitted_awaiting_completion_approval`. The session is `factory_receipt`, `session_id b663b592-…`, `pane_id %140`, `binding: verified` on session_id, tmux_session and pane_id, `live: running`, `activity: idle` (from `miadi_registry`). `result.verified: true` with record `session_completion_proposal:9df56f32-9716-42e9-83d8-47bb863a6414` and the agent's summary ("12 passing tests", REPORT.md, compose.py). `completion: pending_approval`, `closed: false`, and one gate, `completion_approval`, with its approval page.

`mission_status session:b663b592-1199-4a76-93a5-e8dd7959340e`

- 0.1.15: `inferred_primary` → `run_request:d037a90f-…`. That is this fix mission, which only cites the session, so the join was wrong.
- 0.1.17: `factory_bound` → `run_request:f67fe890-…`, the mission the factory delivered to it.

Podcast witness `run_request:17d0ce6c-…`: bound to `a6a27c58-…` pane `%132`, `binding: verified`, `mission_stage: running`, `result: no_result_submitted`. Read only, no steer.

## Steering smoke test (production, this mission's own grant)

`session_steer_request:fae49fc2-1e54-41cd-a36b-ddd7b405ffb1`, 2026-11-04T03:26:48Z:

- Result: `covered_by_grant`, `steer_status: accepted`, `typed: true`, target `miadi-factory-result-steer-close-loop-261103:0.0`, binding `%147` by `factory_receipt`.
- Attempts: 1 of 8 used.
- Peek: an empty prompt. Re-peek: `✻ Beboppin'… (running UserPromptSubmit hooks…)` and `esc to interrupt`.
- The seat answered `STEER-RECEIVED-921`.
- Artifact: `/srv/miadi/connector/steers/session_steer_request-fae49fc2-1e54-41cd-a36b-ddd7b405ffb1.json`, instruction sha256 `bfd03746…`.
- No other session was steered.

## Open

- **O1. GitHub output checks.** jgwill/Miadi is private and the connector host has no `GITHUB_TOKEN`, so the commit and report outputs read `unverified: no_github_token` and the issue `#692` reads `unverified`. A read-only token for the connector's environment would make them `verified` with their sha. Choosing and issuing that token is the open decision.
- **O2. Pane guard.** `/etc/claude-code/skills/dispatch-discipline/pane-write-guard.sh`, which the factory runner uses, has the same furniture filter as R6: a draft containing "for agents" or "ctrl+" reads as clear. The connector no longer has this bug. The guard lives in jgwill/etc-claude-code.
- **O3. Non-Claude seats.** Codex, Copilot and Pi panes refuse steering (`blocked`) until their prompt box can be read.
- **O4. Notes left by the review.** R17: session ids in `refs` reach the read tier through `list_records`; this predates the change. R10: `get_capabilities` makes one synchronous tmux call. R19: repositories whose name starts with a dot are not checked.
