# Adversarial review: the Author's Desk, four commits (2026-10-21)

Written by the review subagent (general-purpose, dispatched by the Opus 5.5 desk seat), returned as text because
the harness refused a subagent's file write; saved verbatim by the seat. Synthesis: `synthesis.md`.

Reviewed: 315b9277 (belts), 5e12be86 (landDesk), 5c8f3ef4 (Latest), 609845b6 (revise, transcribe, acts from the stage), read as committed (`git show HEAD:<path>`). Line numbers are the committed files at HEAD fa4bbec9.

The working tree holds uncommitted changes to `proposals/revise/route.ts`, `transcribe/route.ts` and `desk-client.tsx` (a language choice for the reviser, `verbose_json`, a `Translated` reading aid) and an untracked `app/api/ncp/desk/[episode]/translate/`. They are not part of these commits and were not reviewed.

Probed as a visitor on :3335 (no credentials): `/api/chronicle/episodes/57/belts` answers 404 (community episode hidden), `/api/chronicle/episodes/120/belts` answers 200 with no belts, and the desk's `latest`, `belts` and `GET` answer 403. No visitor leak was found in these four commits.

Git behaviour in F1 was reproduced in a scratch repository: a diverged `git merge --no-edit origin/main` with a content conflict exits 1 and leaves `MERGE_HEAD` and conflict markers, and the following `git commit -- <desk file>` fails with "cannot do a partial commit during a merge".

## Findings

### F1 · high · a desk save can leave the shared chronicle checkout mid-merge with conflict markers

- Where: `app/ncp/desk/lib/desk-store.ts:239-258` (landDesk calls `landPaths` with no preflight and merging allowed), `packages/inquiry-weave/src/git-landing.ts:180-183` (non-fast-forward `git merge --no-edit origin/main`, no abort on failure) and `:357` (the same merge again after a rejected push).
- Scenario: a seat on gaia commits a change to `ep556/episode.yaml` without pushing, and the ilex host pushes a change to the same lines (31 merges in the last 300 commits, one hand-resolved conflict, `c79dad23`). An author then saves a card. `integrateOrigin` sees behind 1, ahead 1, runs the merge, and git stops on the conflict, leaving `MERGE_HEAD` and conflict markers in `/srv/miadi/episodes`. landDesk reports `owed`; every later desk save fails the same way, every other seat's commit in the shared tree is blocked or risks committing the markers, and the episode whose `episode.yaml` holds markers no longer parses. Nobody is told: landDesk never logs `observed`.
- Smallest fix: `preflightChronicle(gitRoot)` first and integrate fast-forward only, returning `owed` on divergence; `integrateOrigin` should `git merge --abort` a merge it started that failed. Log `observed` whenever the state is `owed`.

### F2 · medium · landDesk lands on whatever branch is checked out and reports "landed"

- Where: `app/ncp/desk/lib/desk-store.ts:239-255`; `packages/inquiry-weave/src/git-landing.ts:347-349` (pushMain compares `origin/main..main`, not HEAD). The episode door checks first (`open.ts:199`, `mint.ts:591`); landDesk does not.
- Scenario: while a seat has another branch checked out, or is mid-rebase, an author saves. The commit goes onto that branch, `pushMain` returns "pushed (nothing to push)", and the page says "Kept in the chronicle (<sha>)" while origin never receives it.
- Smallest fix: `preflightChronicle` before `landPaths`; anything but `main` is `owed`.

### F3 · medium · unbounded third-party text written into any person's desk becomes permanent chronicle history

- Where: `app/api/ncp/desk/[episode]/suggestions/route.ts:34-43` (no caps), `:47-53` (creates the desk), `:54` (lands and pushes).
- Scenario: a person holding only `ncp_agent`, or any studio writer, posts a 50 MB suggestion, or a loop of them, to `?author=person-<someone>`. Each is a pushed commit on a main that is never rewound.
- Smallest fix: cap `text`, `rationale`, `uncertainty` (4000) and `sources` (20), cap the body size, and limit suggestions per caller per desk per hour.

### F4 · medium · transcription spends money behind a weaker gate than the revision it serves

- Where: `app/api/ncp/desk/[episode]/transcribe/route.ts:20-28`.
- Scenario: a person with `ncp_write` but not `ncp_agent` cannot revise but can transcribe in a loop; `NCP_AGENT_DISABLED` does not stop it; `request.formData()` parses the whole body before the 20 MB check.
- Smallest fix: the revise gate here (`liveDisabled()`, then `agentLive || sharedWriter`), and refuse on `content-length` before parsing.

### F5 · medium · a retried or concurrent "ask" pays for the model call, then loses the revision

- Where: `proposals/revise/route.ts:139-142` (id from the desk read before the model call), `:143-152`.
- Scenario: two tabs, or a 524 from the public front and a second press: both compute `-revision-N`; the second throws `duplicate_id` after a paid call.
- Smallest fix: compute the id inside the `updateDesk` closure from the fresh desk.

### F6 · medium · after "Ask for a revision", the proposal's record and the reviser's revisions appear as ordinary pending suggestions

- Where: `desk-client.tsx:136` (`pending`), `:791-835`; `revise/route.ts:110,144`; `proposals/route.ts:73-75`.
- Scenario: "Suggestions for you · 2 waiting" lists the group's record and its revision with the generic buttons; accepting the revision there makes the reviser's text the Creative version without "Accept this revision"; declining the record declines the proposal from the wrong place.
- Smallest fix: leave ids starting with `proposal-` out of the suggestions list, as `latest.ts:104` does.

### F7 · medium · the chronicle's history says the author saved what an agent or another person wrote

- Where: `suggestions/route.ts:54` passes the desk's author to `landDesk` (`desk-store.ts:247` subject).
- Scenario: Mia posts a suggestion to Guillaume's desk; the commit reads "ep560 desk: Guillaume saved revision …". Two saves close together are committed once under the first save's revision.
- Smallest fix: give landDesk the actor and the act; name the revision from the content committed.

### F8 · low · revise refuses a person who holds "Ask the story agents" when they entered the studio with their own token

- Where: `revise/route.ts:134-137` uses `reachOfRequest`, which does not read `miadi_ncp_token`; `caller.ts:82-89` does.
- Smallest fix: add `agentLive` to `DeskCaller` and use it in revise.

### F9 · low · the reviser's prompt grows without bound with the desk

- Where: `revise/route.ts:38-57`, `:81`.
- Smallest fix: cap the context's total length, staged and selected cards first, and say what was left out.

### F10 · low · a minor revision never makes the Creative version once the write door exists

- Where: `revise/route.ts:111-115,153-156`; `desk-client.tsx:890`.
- Smallest fix: in the minor path, when the writer is available, create the version from the revised text and record `prompt`.

### F11 · low · "Since you last opened" is moved by every GET of the panel

- Where: `latest/route.ts:25`, `desk-client.tsx:401-414`.
- Scenario: dev mode runs the effect twice; a second tab or a quick reload loses yesterday's mark.
- Smallest fix: record the opening separately, or keep the previous mark when the last one is younger than a few minutes.

### F12 · low · the Latest panel shows decisions as they were when the page opened

- Where: `desk-client.tsx:401-414`.
- Smallest fix: derive suggestion and proposal row states from the current `desk`, or refetch after each save.

### F13 · low · the revision instruction belongs to no group

- Where: `desk-client.tsx:121`, `:943`, `:957,961`, `:259-291`.
- Scenario: a transcription still running lands in the box opened for another group, or in an emptied box, and is sent for the wrong proposal.
- Smallest fix: key the instruction to `{ source, group }`, clear it on Cancel and on opening for another group, keep `busy` during transcription.

### F14 · low · a save can rewrite which Creative version an acceptance made

- Where: `packages/authors-desk/src/validate.ts:369` (`sameDecision` ignores `promptName` and `prompt`).
- Smallest fix: include them in `sameDecision`.

### F15 · low · the public belts door can name a community episode

- Where: `app/chronicle/lib/belts.ts:72-84`, `app/api/chronicle/episodes/[ref]/belts/route.ts:23`.
- Scenario: latent; a public episode's crossing over a community episode's threads would name it to a visitor.
- Smallest fix: drop the caption's source and moment addresses when the source episode is hidden from the caller.

## Contrast with expectation.md (read after the findings above were final)

Found and not expected: F1, F2, F3, F5, F6, F8, F9, F10, F12, F13, F14, F15.

Expected and found: item 1 in part (F7, F1), item 4 (F4), item 6 second half (F11).

Expected and not found:
- Item 2: an accepted agent suggestion steers only the reviser's own text, kept as a separate record.
- Item 3: false. A person with only `ncp_write` is refused by `revise/route.ts:137`. F8 is the opposite failure.
- Item 5: false. The shared reader token resolves to the system reader identity, counted as signed in.
- Item 6 first half: false. `transcribe/route.ts:30` maps `audio/mp4` to `take.mp4`.
- Item 7: not raised. Staging is the select's stated purpose.
- Item 8: false. `belts.ts` skips symlinks, caps file size, and uses the crossing name only as a prefix filter.

REVIEW-DONE 15
