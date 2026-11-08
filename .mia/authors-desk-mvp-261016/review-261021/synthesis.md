# Synthesis: the desk's second review (2026-10-21)

Expectation (seat, committed fa4bbec9 before dispatch) → findings (review subagent, `findings.md`) → this.

## What each side held

- **The review alone** found the one high finding: a desk save could leave the shared chronicle checkout mid-merge
  with conflict markers (F1), and could land on another branch while saying "landed" (F2). I had expected a race
  between two saves; the real defect was that the desk did not check the shared checkout's state before it started
  and did not clean up after it. Ten more of its fifteen were outside my expectation (F3, F5, F6, F8–F10, F12–F15).
- **Both** named the unguarded transcription cost (F4), the commit subject naming the wrong actor or revision
  (F7, my item 1), and "since you last opened" moving on reloads (F11, my item 6).
- **Mine, refuted by the review:** a person with only `ncp_write` reaching the model (false: the gate refused
  them; F8 is the opposite failure), the shared reader token seeing community episodes (it is counted as signed in
  by design), the Safari mime type (already mapped), and a belts path leak (symlinks skipped, sizes capped).

## What was done (jgwill/Miadi, this commit)

| finding | done |
|---|---|
| F1, F2 | `landDesk` runs `preflightChronicle` (main, no merge/rebase/cherry-pick in flight) under the lock; a merge with origin that conflicts is aborted, and the landing is `owed` with the reason logged |
| F3 | suggestions: `text`, `rationale`, `uncertainty` ≤ 4000 characters, `by` ≤ 200, ≤ 20 sources |
| F4 | transcription: the revise gate (`NCP_AGENT_DISABLED`, then "Ask the story agents" or the writer token), and `content-length` refused before parsing |
| F5 | a revision's id is taken from the desk as it is when the revision is kept |
| F6 | a proposal's record and its revisions are no longer listed as loose suggestions |
| F7 | a commit subject names the desk's author and the act with its actor ("Mia suggested a spark") |
| F8 | `DeskCaller.agentLive` from the reach the desk already computes (studio cookie included), used by revise, translate and transcribe |
| F9 | the reviser reads at most 30 000 characters of the desk and says what it left out |
| F11 | openings less than ten minutes apart are one visit; the earlier mark is kept |
| F13 | the instruction belongs to the proposal it was written for; Send and the other doors wait for a transcription to finish |
| F14 | `sameDecision` compares `promptName` and `prompt` (test added; 42 pass) |

## Held, with their reason

- **F10** (a minor revision does not make the Creative version when the write door exists): latent until the
  door lands (jgwill/Miadi#769); fix with the door.
- **F12** (Latest rows keep the state from when the page opened): a reload shows the current state; small.
- **F15** (a public episode's belt naming a community episode): latent, only Episode 57 (community) holds crossings.
- The rate limit per caller in F3 and the upstream `integrateOrigin` abort in F1 belong to
  `@miadi/inquiry-weave`, which the episode door also uses; `landDesk` guards its own landing meanwhile.
