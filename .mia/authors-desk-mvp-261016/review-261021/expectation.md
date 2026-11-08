# What I expect the review of 315b9277..609845b6 to find (written before dispatch, 2026-10-21 15:29)

Seat: miadi-proto-2610150828-writers-authors-desk (Opus 5.5). Reviewer: a fresh subagent, given the
commits and the question, not this file.

1. **landDesk races.** Two saves close together: the second `landPaths` runs while the first holds
   the chronicle lock; I expect a finding that the desk file can be committed at a revision newer
   than the one the response names, or that a save during another seat's merge reports `owed`
   forever if nobody saves again.
2. **Revise route: instruction as prompt injection into the reviser.** The instruction is the
   author's own, so injection is self-inflicted; but the desk context includes accepted suggestions
   written by agents, which can steer the reviser. Expect a medium finding.
3. **Cost door.** `caller.sharedWriter || reach.agentLive`: expect a question whether a person with
   only `ncp_write` reaches the model through their own desk (they should not, by the reach rule).
4. **Transcribe route has no cost gate** beyond being the desk's author; expect a finding that any
   person with a desk can spend Groq calls, and no rate limit.
5. **Latest reads every episode's threads.yaml with no audience check.** Expect a privacy finding
   for community-only episodes shown to a studio reader who is not signed in (shared reader token).
6. **Client:** the MediaRecorder `onstop` closure uses `next.mimeType`; Safari records audio/mp4 —
   expect the filename guess to be questioned. Also `useEffect` for Latest runs once per `query`,
   so a desk opened in two tabs moves "since you last opened" twice.
7. **Editable acts:** "Put one of your cards here" flips a card to `selected` silently; expect a
   finding that this changes card state without saying so.
8. Something I am not looking at: most likely in `app/chronicle/lib/belts.ts` path handling of
   crossing folders, or the belts API for the desk exposing another author's crossing.
