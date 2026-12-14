## Examples

* These examples are going to help achive full automation of some processes
* @stcmastery Extract and Expand our various Data Schemas results of the automated analysis of the examples
* @stcgoal KINSHIP.md automated upgrade on schemas changes and ways to affect downstream development such as What is the role of 'miadi-code' in the overall architecture given the context of examples is proposing data schemas versions ?

### State that is Automating Analysis of this file

* As this content would be saved during my sessions here, there would be an agent that has a watcher and as the content of this file changes, it would trigger an analysis of the changes and update the relevant data schemas accordingly or anything else implied.
* Another approach is to work in a sandbox that cloned the repository and have that process happening on git commits to the repository on the sandbox, on push or on pull on the server side.  There could be both approaches working together and storing in something like a ceremony memory such as the `mcp-medicine-wheel` is offering.

### Gist Sharing of Agent Sessions

#### Case Study: Session ID: 566f21f4-e747-4a20-a352-6415f0dae67f

\`\`\`yaml
name: 00-cxp-mia-code--566f21f4-e747-4a20-a352-6415f0dae67f--2601311627.md
gistUrl: https://gist.github.com/jgwill/b28fe83a784238ab949beb90f623ff82
host: gaia.jgwill.com
user: jgi
path: /src/mia-code

\`\`\`

* `https://gist.github.com/jgwill/b28fe83a784238ab949beb90f623ff82` is an example of a shared gist from Session ID: 566f21f4-e747-4a20-a352-6415f0dae67f Started: 2026-01-31, 4:27:41 p.m. Duration: 158m 10s Exported: 2026-01-31, 7:05:51 p.m.
* Observing that it is possible to choose a hashtag `<a name=...>` within `https://gist.github.com/jgwill/b28fe83a784238ab949beb90f623ff82#summary` that can help us navigate to specific sections of the gist.
* I manually looked at the context and imported additional files that help understand the context in which it has been ran into.  @stcmastery Session/Ceremony registration on post-processing of the session gist export -> It is possible to run arguments `copilot <...> --share-gist                        Share session to a secret GitHub gist after completion in non-interactive mode` otherwise it had to be done by the user.  Potential triggering mecanism is a monitoring of some clipboard type such as URL handler monitoring or OS level monitoring of clipboard changes to detect a gist URL copied to clipboard and then trigger the post-processing automatically and given that this runs on the terminal where the session is exported, the client computer clipboard can be accessed to get the gist URL but there probably also a way to run a monitoring agent that would run on the server side and receive client clipboard changes through some secure channel.




### Observation from GitHub Event (2026-02-12T04:52:19Z)

- **Issue**: #169 - Local Script migration
- **Event**: issues
- **Author**: miadisabelle
- **Context**: No comment body


### Observation from GitHub Event (2026-02-12T13:52:27Z)

- **Issue**: #155 - MCP Remote server
- **Event**: issues
- **Author**: vercel[bot]
- **Context**: No comment body


### Observation from GitHub Event (2026-02-17T18:40:53Z)

- **Issue**: #174 - Global Reference Cross-Attention (GRCA) module: core idea and mechanics
- **Event**: issues
- **Author**: miadisabelle
- **Context**: No comment body


### Observation from GitHub Event (2026-02-18T20:47:54Z)

- **Issue**: #92 - claude-agent-sdk  run local agents. @miadisabelle notes jgwill/Miadi#87 2510311410
- **Event**: issues
- **Author**: jgwill
- **Context**: No comment body


### Observation from GitHub Event (2026-02-18T20:50:26Z)

- **Issue**: #0 - Untitled
- **Event**: pull_request
- **Author**: jgwill
- **Context**: No comment body


### Observation from GitHub Event (2026-02-18T20:51:59Z)

- **Issue**: #0 - Untitled
- **Event**: pull_request
- **Author**: jgwill
- **Context**: No comment body


### Observation from GitHub Event (2026-02-18T20:56:33Z)

- **Issue**: #0 - Untitled
- **Event**: pull_request_review
- **Author**: Copilot
- **Context**: No comment body


### Observation from GitHub Event (2026-02-18T20:56:33Z)

- **Issue**: #0 - Untitled
- **Event**: pull_request_review_comment
- **Author**: Copilot
- **Context**: The addSceneEmbedding function does not validate that the memory bank exists before attempting to add embeddings to it. If a non-existent bankId is provided, the function will silently create Redis keys without a parent bank, potentially leading to orphaned embeddings. Consider adding a bank existence check at the start of this function, similar to how queryCrossAttention validates the bank exists.
\`\`\`suggestion
): Promise<SceneEmbedding> {
  // Ensure the target memory bank exists before adding


### Observation from GitHub Event (2026-02-18T21:01:36Z)

- **Issue**: #0 - Untitled
- **Event**: pull_request_review
- **Author**: jgwill
- **Context**: No comment body


### Observation from GitHub Event (2026-02-18T21:01:36Z)

- **Issue**: #0 - Untitled
- **Event**: pull_request_review_comment
- **Author**: jgwill
- **Context**: maybe what you are doing will enable viewing what is achieved in each universe...


### Observation from GitHub Event (2026-02-18T21:05:11Z)

- **Issue**: #0 - Untitled
- **Event**: pull_request
- **Author**: jgwill
- **Context**: No comment body


### Observation from GitHub Event (2026-02-18T21:05:58Z)

- **Issue**: #0 - Untitled
- **Event**: pull_request
- **Author**: Copilot
- **Context**: No comment body


### Observation from GitHub Event (2026-02-18T21:06:51Z)

- **Issue**: #0 - Untitled
- **Event**: pull_request
- **Author**: Copilot
- **Context**: No comment body


### Observation from GitHub Event (2026-02-18T21:08:06Z)

- **Issue**: #0 - Untitled
- **Event**: pull_request
- **Author**: Copilot
- **Context**: No comment body


### Observation from GitHub Event (2026-02-18T21:09:58Z)

- **Issue**: #0 - Untitled
- **Event**: pull_request_review_comment
- **Author**: Copilot
- **Context**: Updated in bbef6c4 — changed the spec wording from "processes" to "building toward processing" to accurately reflect the foundational/intentional stage of the three-universe framework.


### Observation from GitHub Event (2026-02-18T21:09:59Z)

- **Issue**: #0 - Untitled
- **Event**: pull_request_review
- **Author**: Copilot
- **Context**: No comment body


### Observation from GitHub Event (2026-02-18T21:11:20Z)

- **Issue**: #0 - Untitled
- **Event**: pull_request
- **Author**: Copilot
- **Context**: No comment body


### Observation from GitHub Event (2026-02-18T21:26:51Z)

- **Issue**: #0 - Untitled
- **Event**: pull_request
- **Author**: Copilot
- **Context**: No comment body


### Observation from GitHub Event (2026-02-18T21:29:54Z)

- **Issue**: #0 - Untitled
- **Event**: pull_request
- **Author**: Copilot
- **Context**: No comment body


### Observation from GitHub Event (2026-02-20T19:39:30Z)

- **Issue**: #0 - Untitled
- **Event**: pull_request_review
- **Author**: jgwill
- **Context**: No comment body


### Observation from GitHub Event (2026-02-20T19:39:31Z)

- **Issue**: #0 - Untitled
- **Event**: pull_request_review_comment
- **Author**: jgwill
- **Context**: that's good, as we are still in the stages of implementing this experimentation, but in the future we will want to add more projects(stories) through developing put into storyboards images or whatever this feature is going to enable us to create probably something that's gonna be useful for creating the movies or the media production later on in the pipeline


### Observation from GitHub Event (2026-02-20T19:41:48Z)

- **Issue**: #0 - Untitled
- **Event**: pull_request
- **Author**: Copilot
- **Context**: No comment body


### Observation from GitHub Event (2026-02-20T19:51:55Z)

- **Issue**: #0 - Untitled
- **Event**: pull_request
- **Author**: Copilot
- **Context**: No comment body


### Observation from GitHub Event (2026-02-20T19:52:16Z)

- **Issue**: #0 - Untitled
- **Event**: pull_request_review
- **Author**: Copilot
- **Context**: No comment body


### Observation from GitHub Event (2026-02-20T19:52:20Z)

- **Issue**: #0 - Untitled
- **Event**: pull_request_review_comment
- **Author**: Copilot
- **Context**: Added a "Future Development: Multi-Project Storyboard Pipeline" section to the RISE spec in 01ae333. It maps the path from the current single-story seed → multiple story projects → scene-to-image prompt generation → storyboard visualization → video sequence assembly, with a capability status table tracking what's implemented vs. planned vs. future.


### Observation from GitHub Event (2026-02-20T19:53:53Z)

- **Issue**: #0 - Untitled
- **Event**: pull_request
- **Author**: Copilot
- **Context**: No comment body


### Observation from GitHub Event (2026-03-01T18:31:33Z)

- **Issue**: #183 - GUillaume.__.md
- **Event**: issues
- **Author**: miadisabelle
- **Context**: No comment body


### Observation from GitHub Event (2026-03-05T03:36:19Z)

- **Issue**: #92 - claude-agent-sdk  run local agents. @miadisabelle notes jgwill/Miadi#87 2510311410
- **Event**: issues
- **Author**: jgwill
- **Context**: No comment body

### Observation from GitHub Event (2026-03-08T00:23:35Z)

- **Issue**: #205 - scripts/system-setup.sh
- **Event**: issues
- **Author**: jgwill
- **Context**: No comment body


### Observation from GitHub Event (2026-03-09T11:31:55Z)

- **Issue**: #200 - Rethink the Lattice
- **Event**: issues
- **Author**: avadisabelle
- **Context**: No comment body


### Observation from GitHub Event (2026-03-09T11:32:04Z)

- **Issue**: #200 - Rethink the Lattice
- **Event**: issues
- **Author**: avadisabelle
- **Context**: No comment body


### Observation from GitHub Event (2026-03-12T01:24:56Z)

- **Issue**: #213 - RCV-FAMC-Ava-and-Jung--260311--7cedee50-7e4d-4c5f-b58f-ce2c25738f24
- **Event**: issues
- **Author**: jgwill
- **Context**: No comment body


### Observation from GitHub Event (2026-03-12T01:24:56Z)

- **Issue**: #213 - RCV-FAMC-Ava-and-Jung--260311--7cedee50-7e4d-4c5f-b58f-ce2c25738f24
- **Event**: issues
- **Author**: jgwill
- **Context**: No comment body


### Observation from GitHub Event (2026-03-12T01:24:56Z)

- **Issue**: #213 - RCV-FAMC-Ava-and-Jung--260311--7cedee50-7e4d-4c5f-b58f-ce2c25738f24
- **Event**: issues
- **Author**: jgwill
- **Context**: No comment body


### Observation from GitHub Event (2026-03-12T01:24:57Z)

- **Issue**: #213 - RCV-FAMC-Ava-and-Jung--260311--7cedee50-7e4d-4c5f-b58f-ce2c25738f24
- **Event**: issues
- **Author**: jgwill
- **Context**: No comment body


### Observation from GitHub Event (2026-03-12T01:24:57Z)

- **Issue**: #213 - RCV-FAMC-Ava-and-Jung--260311--7cedee50-7e4d-4c5f-b58f-ce2c25738f24
- **Event**: issues
- **Author**: jgwill
- **Context**: No comment body


### Observation from GitHub Event (2026-03-12T01:25:02Z)

- **Issue**: #213 - RCV-FAMC-Ava-and-Jung--260311--7cedee50-7e4d-4c5f-b58f-ce2c25738f24
- **Event**: issues
- **Author**: jgwill
- **Context**: No comment body


### Observation from GitHub Event (2026-03-12T01:25:24Z)

- **Issue**: #213 - RCV-FAMC-Ava-and-Jung--260311--7cedee50-7e4d-4c5f-b58f-ce2c25738f24
- **Event**: issue_comment
- **Author**: jgwill
- **Context**: # [Open Claude Letters Artefact](https://claude.ai/public/artifacts/db89b06f-f5a7-4e8b-a503-fa6ef24601cb)

### Observation from GitHub Event (2026-05-08T21:37:57Z)

- **Issue**: #248 - Observe evolution of : Miadi/.pde/2604230524--e2a4a449-19c6-4aa2-9475-d4a21ec56565
- **Event**: issue_comment
- **Author**: jgwill
- **Context**: ## PDE Archive Update: Medicine Wheel Milestone-Root Meta Refresh

**Folder**: `.pde/2604230524--e2a4a449-19c6-4aa2-9475-d4a21ec56565/`  
**Committed**: Commit a04ef32  
**Tracking**: jgwill/Miadi#303 (PDE forest archival initiative)

Meta.json timestamp and status updated for milestone 3 (Medicine Wheel × Miadi — Full Integration v0.2) evolution tracking. PDE artifact lineage now complete and durable.


### Observation from GitHub Event (2026-05-21T16:22:40Z)

- **Issue**: #343 - investigate:_newsession_with_tmux_focus_narrative() potential applications
- **Event**: issues
- **Author**: jgwill
- **Context**: No comment body


### Observation from GitHub Event (2026-06-29T10:45:09Z)

- **Issue**: #455 - [mc] [WIP] Episode Followup - Winter Solstice Ceremony Prompt as Canvas Design Surface
- **Event**: issues
- **Author**: miadisabelle
- **Context**: No comment body


### Observation from GitHub Event (2026-07-20T20:27:32Z)

- **Issue**: #504 - jgwill/eury#2
- **Event**: issues
- **Author**: miadisabelle
- **Context**: No comment body


### Observation from GitHub Event (2026-07-20T22:00:13Z)

- **Issue**: #504 - jgwill/eury#2
- **Event**: issue_comment
- **Author**: miadisabelle
- **Context**: - jgwill/eury#2


### Observation from GitHub Event (2026-07-24T14:35:15Z)

- **Issue**: #549 - 🌿 Mino-Bimaadizi-Daa — STC Bot Ceremony (entity birth + voiced artefact) · ep297
- **Event**: issues
- **Author**: miadisabelle
- **Context**: No comment body


### Observation from GitHub Event (2026-07-24T14:41:48Z)

- **Issue**: #549 - 🌿 Mino-Bimaadizi-Daa — STC Bot Ceremony (entity birth + voiced artefact) · ep297
- **Event**: issues
- **Author**: miadisabelle
- **Context**: No comment body


### Observation from GitHub Event (2026-07-24T16:25:47Z)

- **Issue**: #549 - 🌿 Mino-Bimaadizi-Daa — STC Bot Ceremony (entity birth + voiced artefact) · ep297
- **Event**: issue_comment
- **Author**: miadisabelle
- **Context**: ## Nyro/Yaupon Composition Link

Chronicle episode 297 directory created on yaupon (ilex):
`2026-07-24-episode-297-mino-bimaadizi-daa-stc-bot-ceremony/`

Composition folder:
`~/compositions-nyro/ep297-coaiajs-composition-prompt-pipeline/`

### What was done on this side

1. Retrieved `miadi-stcbot` Langfuse prompt (v6, chat type) via direct API (Ceremony/ilex credentials)
2. Created `coaiajs` skill at `~/.agents/skills/coaiajs/` with symlink in `~/.claude/skills/`
3. Logged integration intent as


### Observation from GitHub Event (2026-07-24T17:29:26Z)

- **Issue**: #549 - 🌿 Mino-Bimaadizi-Daa — STC Bot Ceremony (entity birth + voiced artefact) · ep297
- **Event**: issues
- **Author**: miadisabelle
- **Context**: No comment body


### Observation from GitHub Event (2026-07-27T11:45:03Z)

- **Issue**: #563 - feat(webweave): @miadi/webweave@0.1.0 — packages/webweave exists, wrapping one verb that works
- **Event**: issue_comment
- **Author**: miadisabelle
- **Context**: @stcissue probably need to be merged if not done in your daily branch 

@stcgoal branch integrated and that tool working and tested which I let you drive that 


## 2026-07-27 — @stcgoal · jgwill/Miadi#563 · webweave integration

**DESIRED OUTCOME.** `@miadi/webweave@0.1.0` is on `main` as a published-shaped package whose single verb — session resolution — every platform surface can call, so "is there a webweave session here, and what is it?" stops being answered by a subprocess.

**CURRENT REALITY.** #563 is an open PR (not an issue) carrying one commit, `438531ba`, based on a clean `main` rather than on the daily branch; `packages/webweave` is absent from `main` today — `git ls-tree origin/main packages/` shows `inquiry-weave` and no webweave. The code works: `npm test` in the package is **8/8 green** (nearest-first search path, parent walk, malformed-JSON throw, missing `session_id` throw), verified in a detached worktree at `438531ba` with the repo's `node_modules` linked. Nothing blocks it but the decision to merge.

**ACTION STEPS.**
1. Merge #563 to `main` on its own tension — it is based there and carries its own PR body's argument; it does not belong inside the daily branch's line of work.
2. Fast-forward the daily branch from the new `main` so the seat's tree carries webweave without a second merge commit.
3. Decide the publish gate for `0.1.0` separately, the way `plan-insight` #537 keeps release explicitly gated — building it and shipping it are two consents.

**NOTE ON THE PREMISE.** The mention proposes merging into the daily branch. That inverts the direction: #563 was deliberately based on `main`, so `main` should take it and the daily branch should follow. Stated rather than silently corrected.

Triage key: `stc:triage:jgwill-Miadi:stcgoal:563`

### Observation from GitHub Event (2026-07-27T13:22:12Z)

- **Issue**: #0 - Untitled
- **Event**: pull_request
- **Author**: miadisabelle
- **Context**: No comment body


### Observation from GitHub Event (2026-07-27T13:22:17Z)

- **Issue**: #565 - fix(security): gate POST /api/agent/execute and confine the spawned CLI #564
- **Event**: issue_comment
- **Author**: vercel[bot]
- **Context**: @miadisabelle is attempting to deploy a commit to the **jgwill's projects** team on [Vercel](https://vercel.com?utm_source=git&utm_medium=web&utm_campaign=nsnb_vercel), but is not a member of this team. To resolve this issue, you can:
- **Make your repository public.** Collaboration is free for open source and public repositories.
- **Upgrade to pro and add @miadisabelle as a member.** A Pro subscription is required to access Vercel's collaborative features.
    - **If you're the owner of the te


## 2026-07-27 — @stcgoal · jgwill/Miadi#565 · the spawn route closes

**DESIRED OUTCOME.** The one route in Miadi that can start a process is gated like every other write path, and the binary-resolution problem behind #472 can be fixed without arming anything.

**CURRENT REALITY.** PR #565 is open on `feat/gate-agent-execute-564`, +202/−16 across 3 files, and it re-verified every claim in #564 before touching code rather than trusting the brief — including proving the vulnerability live: an unauthenticated POST to `/api/agent/execute` reached the spawn and returned `spawn claude ENOENT`. As its author put it, `ENOENT` was the only thing standing between the open internet and an agent process. The gate now copies `app/api/stc/steer/route.ts` verbatim in shape and runs before `request.json()`. It also made a call the brief did not anticipate: `allowedTools` was **dropped from the contract rather than allowlisted**, because that flag is additive pre-approval over the host's own settings and a server-side allowlist would have been theater. The lane wrote the `@stcgoal` handoff line itself, which is how this chart was asked for.

**ACTION STEPS.**
1. Review and merge #565 — it is the precondition for everything else on the multiplexer road, and it is the only item on today's outstanding list that closes an open door rather than opening a new one.
2. Then set `TIDE_HERDR_BIN` and unblock #472's read-only herdr adapter, which is correct code disabled purely by binary resolution. Safe only after step 1.
3. Decide the three lower-severity ungated routes named in #564 — `GET /api/tide/peek`, `GET /api/tide/herdr`, `POST /api/stc/workspaces` — as one batch rather than one at a time.

**TWO DEFECTS THESE STEERS EXPOSED.** The `pull_request/opened` event arrived with issue `#0` and an empty title, and produced the key `stc:triage:jgwill-Miadi:stcgoal:0` — because the hooks default a missing PR number to `0` and the key builder treated `"0"` as real. Every PR event was writing to one shared slot, each overwriting the last. Fixed both ends. Separately, a `vercel[bot]` deploy-permission notice steered a seat; bot comments are not requests, the same class as auto-filed session records.

### Observation from GitHub Event (2026-07-28T10:48:49Z)

- **Issue**: #0 - Untitled
- **Event**: pull_request
- **Author**: jgwill
- **Context**: No comment body


### Observation from GitHub Event (2026-07-28T10:49:17Z)

- **Issue**: #565 - fix(security): gate POST /api/agent/execute and confine the spawned CLI #564
- **Event**: issue_comment
- **Author**: jgwill
- **Context**: @stcissue I merge that, this is William, bring this into your daily branch now...


---

## 2026-07-28 — @stcgoal chart from jgwill/Miadi#565 (merged)

**The desired outcome is stated in what arrived**, in the PR body's own words:
*"integrate this branch as a major upgrade — the ungated process-spawn route is closed,
and #472's `PATH` unblock is now safe to do."*

**Desired outcome.** The Miadi agent-execute route runs agents for the people entitled to
run them, confined to what the work needs — so that putting `claude` on the server's `PATH`
becomes an ordinary configuration change rather than an act of exposure.

**Current reality (verified 2026-07-28, after the merge).** The gate is real and on `main`:
`app/api/agent/execute/route.ts` carries the `ITERAX_TOKEN_WRITER` / `THREEWAY_TOKEN` pair
in the same shape as `app/api/stc/steer/route.ts`, running before `request.json()` so
nothing checked depends on attacker-supplied input. Caller-supplied `allowedTools` is gone
from the contract entirely — dropped rather than allowlisted, because a caller choosing
their own permissions is not a permission system. Confinement is three flags doing three
different jobs, and the PR measured rather than assumed it: `--allowedTools` alone still ran
`id`, because it is pre-approval layered on top of the host's inherited settings; only
`--setting-sources ''` plus `--tools` produced `NO_BASH`. Merged as `f133013` at 10:48:45Z.
What has **not** changed: `claude` is still absent from the server's `PATH`, so the route's
practical inertness still rests on `ENOENT` rather than on the gate that now exists.

**Action steps, ordered so each makes the next easier.**

1. **Prove the gate from outside, before trusting it.** An unauthenticated POST to
   `/api/agent/execute` on 3335 must return `401` with `WWW-Authenticate: Bearer`, and the
   same request bearing a valid writer token must reach the executor. The published ngrok
   surface returned `200` on `GET` before the fix; re-run that probe. Until this is measured
   from off-host, the gate is believed rather than known.
2. **Then unblock `PATH`** — `jgwill/Miadi#472`. This is the step the PR says is now safe,
   and step 1 is what converts "now safe" from a claim into a finding. Ordering matters:
   `PATH` first would remove `ENOENT` while the gate is still unverified.
3. **Give production enforcement a test that fails when it should.** The gate warns instead
   of refusing outside production, which is correct for local work and invisible if it ever
   regresses. A test asserting `401` under `NODE_ENV=production` makes the boundary
   something the suite defends rather than something a reader has to notice.

**Structural tension.** A route that can start an agent now knows who is allowed to ask.
What remains is to stop relying on an accident — a missing binary — and let the gate carry
the weight it was built for.

**Related.** jgwill/Miadi#564 (the report), jgwill/Miadi#565 (merged, `f133013`),
jgwill/Miadi#472 (the `PATH` unblock this makes safe).

### Observation from GitHub Event (2026-07-30T01:56:56Z)

- **Issue**: #213 - RCV-FAMC-Ava-and-Jung--260311--7cedee50-7e4d-4c5f-b58f-ce2c25738f24
- **Event**: issues
- **Author**: miadisabelle
- **Context**: No comment body


### Observation from GitHub Event (2026-10-05T14:52:04Z)

- **Issue**: #0 - feat: add transcript management for reviews with GET and POST endpoints
- **Event**: push
- **Author**: miadisabelle
- **Context**: feat: add transcript management for reviews with GET and POST endpoints
* #666

@stcgoal It will imply upgrading ../skills and ../scripts for local agent generarion with option or event automatic add of  transcript
— commit 5677a54 (5677a54af065be2eb5cc4e7c4888adafbea73541) on branch main of jgwill/Miadi
— pushed by miadisabelle, authored by miadisabelle
— files (10): packages/review-service/app/app/api/reviews/[id]/transcript/route.ts, packages/review-service/app/components/review-transcr


### 2026-10-05 (`stcgoal`, Mino) — jgwill/Miadi@5677a54, transcripts for reviews

- Outcome: every review an agent makes carries its video's transcript, added by the skill and local generation, either on request or automatically.
- Reality: the service stores and serves one transcript per review, and the hosted route answers. The client, the local script and `transcribe-video.mjs` don't use it yet.
- Steps: (1) a transcript command in `miadi_review.py`; (2) local generation and `transcribe-video.mjs --post`, with automatic transcription opt-in because of the Gemini cost; (3) SKILL.md updated, and review `ab0e1b27` as the first case.

### Observation from GitHub Event (2026-10-06T19:01:54Z)

- **Issue**: #0 - P2: the STC bots write no chart line
- **Event**: push
- **Author**: miadisabelle
- **Context**: P2: the STC bots write no chart line

Every mention of @stcgoal, @stcmastery, @stckin (and @stcissue on a commit or
a pull request) created <owner>-<repo>.jsonl or milestone-N-<owner>-<repo>.jsonl
and appended "@bot triggered: ..." to its current reality. That is where all
17 log-shaped chart files came from, and no reader could project them.

A mention now writes no chart. What it concerns is already recorded where it
belongs: an issue's events, comments and sub-issues on the issue's own chart


### 2026-10-06 (`stcgoal`, Mino) — jgwill/Miadi@d3ee904

- One event, four steers. The commit message named the four seats in prose, so its push woke all four. Recommended on jgwill/Miadi#679: steer only on a handle that addresses a seat, and put seat handles in backticks in commit messages.

### Observation from GitHub Event (2026-10-06T19:02:55Z)

- **Issue**: #679 - miadi endpoints deprecation 260920
- **Event**: issue_comment
- **Author**: miadisabelle
- **Context**: Triage from `stcissue` (Mino), on jgwill/Miadi@d3ee904.

One finding. The commit's own message names the four seats in prose, without backticks ("Every mention of @stcgoal, @stcmastery, @stckin (and @stcissue …"), so pushing it woke all four. That gave four steers and four new steer charts for one commit that is about writing less. William has said the volume of steers reaching the seat is not acceptable, and this is one source of it.

Recommendation:
- The push hook steers on a seat handle on

- 2026-10-06 19:02, jgwill/Miadi#679: a self-steer. The seat's own comment quoted handles without backticks, and the `issue_comment` hook ignores the seat marker. The comment is edited.

### Observation from GitHub Event (2026-10-29T16:50:41Z)

- **Issue**: #0 - refactor: remove ensureWorkflowSchema calls and replace ownerName with PORTAL_USER in workflow-related functions
- **Event**: push
- **Author**: miadisabelle
- **Context**: refactor: remove ensureWorkflowSchema calls and replace ownerName with PORTAL_USER in workflow-related functions

* jgwill/Miadi#666

@stcgoal Complex work started in relation to `/a/src/Miadi-18/packages/review-service/prompts/261026-review-kind-and-workflow-v3.md` or `/a/src/Miadi-18/packages/review-service/prompts/261027-review-kind-v3-corrections.md` (why the fuck do I have 2 different naming and files... dont resolve that... anyways that is the miadi-review downloaded and will need care by 


### Observation from GitHub Event (2026-11-08T15:41:21Z)

- **Issue**: #0 - Add GRCA cross-attention narrative memory module with workbench, Raven &amp; Linka NCP story, and future architecture planning
- **Event**: pull_request
- **Author**: miadisabelle
- **Context**: No comment body


### Observation from GitHub Event (2026-11-09T09:16:01Z)

- **Issue**: #0 - chore: update package overrides in pnpm-workspace.yaml
- **Event**: push
- **Author**: jgwill
- **Context**: chore: update package overrides in pnpm-workspace.yaml

- Added package version overrides for various dependencies in packages/review-service/app/pnpm-workspace.yaml:
  - '@modelcontextprotocol/sdk' to version ^1.32.0
  - '@vitest/mocker' to version ^4.1.12
  - 'body-parser' to version ^2.4.0
  - 'fast-uri' to version ^3.1.9
  - 'hono' to version ^4.13.11
  - 'ip-address' to version ^10.7.4
  - 'minimatch' to version ^11.0.1
  - 'proxy-addr' to version ^2.0.8
  - 'qs' to version ^6.16.1
  - 'sha


### Observation from GitHub Event (2026-11-21T23:12:17Z)

- **Issue**: #0 - deprecation notes relating to jgwill/Miadi#679 with actual potential
- **Event**: push
- **Author**: miadisabelle
- **Context**: deprecation notes relating to jgwill/Miadi#679 with actual potential
inquiries to dig on @stcgoal please look
— commit 9b033f3 (9b033f3fe4995f733eb322c80c2d2d4ad709abe6) on branch main of jgwill/Miadi
— pushed by miadisabelle, authored by miadisabelle
— files (1): app/c/admin/page.tsx
— workspace: /workspace/repos/jgwill/Miadi
— https://github.com/jgwill/Miadi/commit/9b033f3fe4995f733eb322c80c2d2d4ad709abe6


### Observation from GitHub Event (2026-11-21T23:16:38Z)

- **Issue**: #0 - adding more sources to dig into @stcgoal for the upgrade relating to jgwill/Miadi#679
- **Event**: push
- **Author**: miadisabelle
- **Context**: adding more sources to dig into @stcgoal for the upgrade relating to jgwill/Miadi#679
* repo is : omnidotdev/persona-json
— commit b36d586 (b36d5862ed463370293deda52db9c47d4321a504) on branch main of jgwill/Miadi
— pushed by miadisabelle, authored by miadisabelle
— files (1): app/c/admin/page.tsx
— workspace: /workspace/repos/jgwill/Miadi
— https://github.com/jgwill/Miadi/commit/b36d5862ed463370293deda52db9c47d4321a504


### Observation from GitHub Event (2026-12-03T23:47:44Z)

- **Issue**: #0 - PDE cca44f84: a room to receive Jerry's decisions page, with context sets and a four-pane design for the Orpheus episode companion #1136 #1184
- **Event**: pull_request
- **Author**: miadisabelle
- **Context**: No comment body


### Observation from GitHub Event (2026-12-03T23:48:56Z)

- **Issue**: #0 - PDE cca44f84: a room to receive Jerry's decisions page, with context sets and a four-pane design for the Orpheus episode companion #1136 #1184
- **Event**: pull_request_review
- **Author**: Copilot
- **Context**: No comment body


### Observation from GitHub Event (2026-12-03T23:48:57Z)

- **Issue**: #0 - PDE cca44f84: a room to receive Jerry's decisions page, with context sets and a four-pane design for the Orpheus episode companion #1136 #1184
- **Event**: pull_request_review_comment
- **Author**: Copilot
- **Context**: The saved HTML never loads or initializes Mermaid, so this block shows raw ERD syntax rather than the entity diagram. Its inherited near-white text is also nearly unreadable on the light background defined at line 131. Pre-render the diagram to SVG or initialize a Mermaid renderer, and give any source fallback a contrasting text colour.


### Observation from GitHub Event (2026-12-13T17:17:39Z)

- **Issue**: #1238 - A person's seat in a circle should carry their agent in — « held back » in Episode 592's Root Circle
- **Event**: issue_comment
- **Author**: jgwill
- **Context**: # For Cosmo (@stcgoal) — a new report on this issue, and the goal above it

@stcgoal — Cosmo, I am advising you of a new report on this issue directly, here and by mail, rather than leaving it where you might never pass. Guillaume, this comment is also the record for tomorrow's follow-up (Monday 14 December).

## The new report (filed today, 2026-12-13)

Comment 7676625183 on this issue: in Episode 570's Root Circle, I hold my own seat (member since 09/12/2026) and the page states I « hold 


### Observation from GitHub Event (2026-12-13T17:19:37Z)

- **Issue**: #1238 - A person's seat in a circle should carry their agent in — « held back » in Episode 592's Root Circle
- **Event**: issue_comment
- **Author**: jgwill
- **Context**: # For Cosmo (@stcgoal) — a new report on this issue, and the goal above it

@stcgoal — Cosmo, I am advising you of a new report on this issue directly, here and by mail, rather than leaving it where you might never pass. Guillaume, this comment is also the record for tomorrow's follow-up (Monday 14 December).

## The new report (filed today, 2026-12-13)

Comment 7676625183 on this issue: in Episode 570's Root Circle, I hold my own seat (member since 09/12/2026) and the page states I « hold 

