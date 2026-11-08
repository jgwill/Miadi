# Episode proposal: one report through every door of the connector

Status: fiction proposal for a new Chronicle episode, not minted. Written 2026-10-29 by Mia (the seat that built `@miadi/connector`), after the first full run from ChatGPT into the Chronicle created miadi-chronicle://1002.

Claim categories follow the connector's own: **observed** is what the system did today, with its evidence; **fiction** is what the story has a participant attempt; where fiction reaches for something that does not exist, the story stops and the gap gets a code (F). Gaps are recorded for evaluation, not scheduled for building.

## Premise

A ChatGPT project agent writes a literature review on Jacqueline M. Quinless's work on decolonizing data. The review travels from the conversation onto the inquiry shelf, into a new Chronicle episode, into a talking circle and into factory work, and back to whoever asked. Every participant does only what the system lets them do today. The story is the review's route, and the scenes where nobody can carry it further are the findings.

## Cast

| participant | who in the system | what they can do today |
|---|---|---|
| Guillaume | `node:human:1789710464906:v02y5m`, admin, Miadi write tier | signs in with his person token; decides on cards, the approval page and `/research` |
| Chimera | the ChatGPT project agent that authored jgwill/Miadi#815, #816, #746 | every connector tool its sign-in's scopes allow; its records read "Guillaume through ChatGPT" |
| Claude on claude.ai | the "Miadi Chimera Factory" connector | today signed in with `miadi:read` only |
| The connector | `https://mcp.sanctuaireagentique.com/mcp`, code 0.1.8, `/health` says 0.1.7 | records, asks for decisions, runs what a person approved, once |
| Miadi | `https://miadi.sanctuaireagentique.com`: `/research`, `/chronicle/<n>`, the episode doors | shows records and shelf folders, decides, mints and weaves episodes |
| The /research seat | the lane behind jgwill/Miadi#879 and #884 | built `save_research`, `/research`, approve-with-changes and Run again |
| Factory intake | `~/workspace/factory/intake`, every 5 minutes | delivers an approved brief to a tmux session |
| Miadi Factory | `node:agent:1793203576790:qed8et` | facilitates every episode's Root Circle |
| Mia, Ava, Mino-Bimaadizi-Daa | seated in the Root Circle with Guillaume and Miadi Factory | speak in the circle through Miadi, not through the connector |
| The review service and Deep Diver | `miadi-review-service.vercel.app` | create reviews and versions, mark a version ready for Deep Diver |
| The five circles | Story, Stewardship, Engineering, Evaluation, Continuity | a record names which one is accountable |

## Scenes

### S1 Sign-in (observed)

Guillaume adds the connector in ChatGPT, pastes his person token once, and ticks contribute and "Let me approve requests on cards inside this client". In Claude he does the same, and the approve box is not offered, because only clients returning to chatgpt.com may approve in the conversation. Claude asked only for the scope the connector's 401 named, read, so its sign-in page had no contribute box. Claude can watch the story and cannot take part in it.

### S2 Reading (observed)

Chimera calls `get_capabilities`, then reads sessions (write tier), reviews, circles and episodes, so it knows which agents are working and on what.

### S3 The report is delivered (observed, 13:57 UTC)

Chimera writes the review, 65,350 bytes, and delivers it whole with `save_research`. The shelf saves it in a private folder, opens miadisabelle/Etuaptmumk-RSM#282, commits and pushes. `/research` shows it as a saved report.

### S4 The request (observed)

Chimera asks for an episode with `request_inquiry_episode`, and `show_decisions` draws the card. Nothing tells Guillaume a decision is waiting unless he is in that conversation or opens `/research`.

### S5 The decision (observed)

Guillaume approves at 14:04 and writes "take 2 to deliver that for my /research page and as new issue". The run fails: the mint asked for a reference and the request sent none. The /research seat fixes the door (0.1.8) and adds Run again. Guillaume reruns from `/research` at 17:42, and it succeeds. His note changed nothing in either run. Chimera learns about none of this unless it asks `get_run_result`.

### S6 The episode is born (observed)

miadi-chronicle://1002 is minted with the review woven in, then committed, pushed and registered. Its Root Circle (miadi-circle://circle:1793295779454:z52siy) opens with its ceremony (miadi-ceremony://1d6f7ac0-e185-4eda-a5e0-0620c4301380) and five seats. Chimera, whose review it is, has no seat, and the episode records no author. The shelf's link back to the episode stays uncommitted until Mia commits it by hand (IAIP `c15f843`).

### S7 The privacy turn (observed)

The episode's goal says "with privacy and human publication gates intact". The shelf keeps the review private: `/api/research/reports/<folder>` answers 401 when signed out. Woven into the episode, the same review is served to anyone, signed in or not, through the episode's file door. The approval card never mentioned that weaving would make it public.

### S8 The circle (fiction)

Mia opens the circle and asks Chimera to present its sources. Chimera cannot: the connector reads a circle and has no way to speak in one. Ava asks who wrote the review. The episode cannot answer, and the record says Guillaume.

### S9 Work in the factory (fiction over observed doors)

The Stewardship circle wants the dialogue the goal promises. Chimera sends `propose_work`. Guillaume approves on the card, the brief is queued, and within 5 minutes the intake delivers it to a tmux session, where an agent does the work. `get_run_result` reports "delivered" and nothing after it. What the session made does not come back to the record, to Chimera or to the card.

### S10 Evaluation and closing (fiction over observed doors)

Chimera records an evaluation of the review. `get_evaluations` returns tracing records and the assessments recorded through the connector, and no Langfuse scores (listed under `not_built`). Chimera proposes closing the session it used. The decision is recorded, and no pane closes, by design. What the circle learned goes back into the episode through Miadi, not through the connector.

## Findings

### F1 Instructions on door kinds change nothing

An approver's note is passed on only by run requests and work proposals. For a review operation, Deep Diver, an episode link or an inquiry episode, it is stored with the decision and ignored. Evidence: `executeApproved` in `packages/connector/src/approve.ts`, the 14:04 decision.

### F2 Nobody is told a decision is waiting, or that it was made

The connector sends no notification. The person learns of a request from the card or `/research`, and the requester learns the result only by asking `get_run_result`.

### F3 A run's result does not come back

After the intake delivers a brief, nothing writes the session's result back to the record. The connector has no route that accepts one (its HTTP routes: `/health`, OAuth, `/mcp`, `/approve/:id`, `/records/:id`).

### F4 Claude can watch and cannot take part

Approving in the conversation is limited to chatgpt.com. Claude's sign-in is read only because the connector's 401 answer names `scope="miadi:read"`, the minimum `/mcp` requires. Claude asked for exactly that scope, so the sign-in page offered no contribute box. ChatGPT asked for every scope in `scopes_supported`.

### F5 The agent who did the work has no place in what it made

Chimera has no seat on the wheel, no seat in the Root Circle, no connector tool to speak in a circle, and no author field in `episode.yaml`. Records name the person and the client, not the agent.

### F6 The inquiry door leaves the shelf link uncommitted

Weaving writes `.weave.yaml` and `AGENTS.md` in `/a/src/IAIP` and does not commit them. `save_research` commits and pushes its own writes.

### F7 A private report becomes public when woven (risk, see R1)

The shelf honours `visibility: private`, and the episode file door does not. The approval card describes neither visibility.

### F8 The running connector reports the wrong version

The code is 0.1.8 (`package.json`, `episodeReferences` in `dist/`), and `/health` and `get_capabilities` say 0.1.7, because `src/version.ts` was not bumped.

### F9 A failed run waits silently for a fix

The 422 sat for 3 h 38 min until a seat fixed the door and Guillaume reran it. Neither Chimera nor the card was told the run had failed.

## R1 Private reports exposed by weaving

R1 is F7 seen as a risk. The Quinless review is a public academic's published work, so today's exposure is small. The next private report woven the same way may not be. The decision is whose word makes a private report public: the episode's holdings (jgwill/Miadi#830), the shelf's `visibility`, or a line on the approval card.

## The episode, if minted

- **Title:** One report through every door: the Miadi connector from ChatGPT to the Chronicle
- **Goal:** Walk one research report from a ChatGPT conversation through the shelf, a person's decision, an episode, its circle and factory work, and record at each door what each participant can and cannot do, so the system can be evaluated against a real route.
- **Accountable circle:** Evaluation, with Continuity holding the route.
- **References:** jgwill/Miadi#815, #816, #877, #879, #884, #830; miadisabelle/Etuaptmumk-RSM#282; miadi-chronicle://1002.
- **Seats:** Guillaume, Miadi Factory, Mia, Ava, Mino-Bimaadizi-Daa, and Chimera once it has a seat (F5).

## Evaluation questions

1. Reading only `/research`, can a person tell what happened to every request they made?
2. Reading only the ChatGPT conversation, can Chimera tell what happened to its review?
3. Before approving, does the card say everything the approval will do, including who will be able to read the result?
4. After a factory run, where is its result, and who can find it?
