# The brief the factory mail seat gave the T8 session, 2026-11-23 19:45 EST

Copied unchanged from the mail seat's scratchpad (`/tmp/claude-1007/-a-src-Miadi-18/c06e9b53-88c1-4d0b-bf72-90c3ff273c2c/scratchpad/brief-t8-connector-participants.md`, session c06e9b53), which a reboot clears. It is the prompt this session started from: `mct new T8 t8-connector-for-episode-participants-2611231942 … --prompt-file` at 2026-11-24 00:44:58 UTC. Kept here so the folder holds what opened the work beside what the work answered.

---

You are a T8 session (software development), opened by the factory mail seat for Guillaume. The mail seat is tmux `f1-t6-mailing-and-prep-atelier-jerry-2611131123`, session c06e9b53, Claude Opus 5.5. You run on Fable 5.2, because this work is synthesis and judgment: deciding what specifications and which issue models his request should become.

Guillaume wrote to the factory by email on 2026-11-23 at 19:39 EST, with Stacy and mia@jgwill.com in copy. His words, verbatim, are in `input-prompt-261123.md` in this folder. After them is the email from Sugi, Gérico's agent, that he answers. Read the file whole before anything else. Guillaume is also called William. Gérico is also called Jerry.

## Your task

1. **Decompose his message.** Load `pde-vessel-ceremony`. Run `miaco decompose run -P input-prompt-261123.md -e claude -m opus -w /a/ws/miadisabelle/mightyeagle-connector-participants-261123`, then move `input-prompt-261123.md` into the new `.pde/<stamp>--<uuid>/` folder as `input-prompt.md`.

2. **Write the specification.** Load `rise-framework`. Write it in `rispecs/<a name you choose>/`, with:
   - SPEC.md
   - 01-current-reality.md
   - `<topic>.kin.md`
   - STATUS.md
   - a row in `rispecs/README.md`

   It covers:
   - **a. Usage scenarios for episode participants.** These are people, and their agents, who take part in episodes and leave comments. They work from a machine that holds no episode and nothing of Miadi. Gérico's Space "Banque d'épisodes", built in Muse as Sugi describes it, is the first case. Its internals are known only from Sugi's email: mark them unverified.
   - **b. Connector tools aligned with that Space.** For example: reading an episode's media, commenting at a position in a media file, finding the comments on an episode, and keeping sending apart from publishing.
   - **c. The connector's relation to the platform.** Name the `app/api` routes the connector calls or would need, and what the platform must change. Read `packages/connector/src/` and `app/api/` in this worktree.
   - **d. Comments on the arrival wall.** `app/page.tsx` is the arrival page. A signed-in person reads `components/wall/wall.tsx`. A visitor reads `components/wall/signed-out-arrival.tsx`.
   - **e. The Space as a prototype.** How an outside experience like it becomes part of the specifications, through "compositions de modification" that name the places in pages and APIs it touches.
   - **f. Any other relations you find.**

   Put E1 and E2 (below) in the current reality.

3. **Research the issue models.** Load `deep-research-foundations`. Find the kinds of issue and what each must carry: an improvement suggestion, a new feature request, a bug report, and the other kinds the sources name. Write it as a packet `foundations/<topic>/` in this repository, and check each work at its source.

   Then, in the spec, propose two things:
   - how a person or an agent decides which kind a new issue in miadisabelle/mightyeagle is;
   - the issue templates that would carry the models.

   Do not add the templates to `.github/`.

4. **Commit and push.**
   - Commit by path, never `git add -A`.
   - Push the branch `connector-participants-261123` to the remote `fork`.
   - Integrate into the fork's main: `git fetch fork main`, merge, then `git push fork HEAD:main`. This is how the other seats of the day landed their specs on miadisabelle/mightyeagle main.
   - If a push is rejected, integrate and retry. Never force.

5. **Open one issue.** Load `structural-issue-authoring`, then open one issue in miadisabelle/mightyeagle. It names the spec, the packet and the PDE folder. Classify it with your own issue models: this is their first test. Then commit a STATUS line in the spec folder that names the issue.

## Facts verified by the mail seat on 2026-11-23 between 19:40 and 19:50 EST

- **This worktree.** `/a/ws/miadisabelle/mightyeagle-connector-participants-261123`, branch `connector-participants-261123`, at `e396facb`, which is `fork/main`.
  - Remote `fork` is miadisabelle/mightyeagle, described as "fork of jgwill/Miadi for cascading on Eury". Remote `origin` is jgwill/Miadi.
  - `gh` is logged in as miadisabelle.
  - Guillaume named eury's checkout, `/usr/local/src/mightyeagle`. It was at the same commit, `e396facb`, at 19:4x EST. Work here, not on eury.
- **The connector** is `packages/connector/src/tools.ts`:
  - `append_observation` at line 1606, `get_context` at 653, `get_evidence` at 901, `list_records` at 1245;
  - `touching`, at 535, compares references as they are written.
- **Gérico's first published comment** is `observation:2626dde3-7ade-4e9e-84cb-e4834424d23c` in `/srv/miadi/connector/ledger.jsonl`. Read that file only, never write it.
  - Text: "Test for Willam".
  - Time: 2026-11-23 19:30:54 UTC.
  - refs: `["miadi-chronicle://92"]`, and no circle.
  - idempotency_key: `banque-episodes-92-a898a606`.
  - intention: names `episode092-relational-accountability-overview.mp3` at 105 s.
  - actor: "Jerry (Gerico)".
- **E1.** The connector compares episode addresses as strings, so `miadi-chronicle://92` does not match `miadi-chronicle://092`. Other records write three digits. `@miadi/reference-ui` parses both to the number 92.
- **E2.** No episode page shows the observations that name it: nothing in `app/chronicle` reads observation records.
- **The public files route.** Without a token, `/api/chronicle/episodes/092/files` on :3335 answered 404, because of `episodeHiddenFromRequest` (jgwill/Miadi#712). Episodes 575, 044 and 257 answered 200.
- **miadisabelle/mightyeagle.**
  - It has 27 issues, the latest is #33, and issues and PRs share numbers.
  - Its labels are GitHub's defaults plus `v0`.
  - It has no `.github/ISSUE_TEMPLATE`.
- **Foundations here.** No packet covers issue kinds. The nearest are `annotation-as-coordination`, `software-supply-chain-and-release-engineering` and `delegation-and-adjustable-autonomy`.
- **Where the factory's answers are recorded.** The factory's answer to Sugi and what it checked are in the chronicle, in `_staging_for_new_episodes/mail-presence-261120/feedback.md`, section uid 195, commit `099ab7d2`.

## Not yours

- No change to connector or app code. Write specifications only.
- No email, and no message to Gérico, Sugi, Stacy or anyone else.
- Do not type into any other tmux session. Do not reach Jerry's sessions on eury.
- No npm publish, and no `release.mjs`: a release runs from jgwill/Miadi. No deploy, and no rebuild of :3335.
- Do not write to `/srv/miadi`, neither the connector ledger nor the chronicle. Read only.
- Do not touch `/usr/local/src/mightyeagle` on gaia. It is the main checkout of another branch and holds other people's uncommitted edits.
- Open one issue only. No PR, and no new labels.

## Done when

- Commits on miadisabelle/mightyeagle main hold the `.pde/` folder, the `rispecs/` folder and the `foundations/` packet.
- The issue exists.
- You have written `/a/ws/miadisabelle/mightyeagle-connector-participants-261123/DONE-261123.md` last. Never commit it. It holds:
  - the commit hashes on fork main;
  - the issue URL;
  - the spec path and the packet path;
  - what you could not verify;
  - your model class;
  - at most one question for Guillaume, only if the work cannot settle it.

The mail seat reads DONE, checks your claims, and writes to Guillaume. You do not write to him.
