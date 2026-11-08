# What I expect the review of 4ce62ab2..09678c19 to find (written before reading it)

Model class: Opus 5.5. Written 2026-10-13, before the second opinion runs (jgwill/Miadi#781).

1. Voice matching (`buildCompanionThread`): a very short voice part ("Yes.") can match an
   earlier reply that holds the same words. The "latest reply posted before the voice" rule
   reduces it; I expect the reviewer to name it, and I judge it acceptable.
2. `usePlayer`: the pause/resume path and `onEnded` read `playing` from the render closure.
   I expect no defect there, possibly a remark on a stale closure.
3. The opener moved into the package keeps its behaviour; the reviewer may find a difference
   from the old cockpit opener (seat now sent in every request body; the secondary button
   background changed from #1f1c14 to transparent).
4. Privacy: fixed in 09678c19 (session names, thumbs). I expect the reviewer to find another
   field that reaches a public reader: `take` ids on replies (take timestamps), the `seat`
   string for voice-only turns, or related hrefs to Langfuse.
5. The conversation page calls `getEpisodeRoom` twice (metadata with a stub, page with the
   ledger); a reviewer may call the metadata read wasteful.
6. Boundary I have not tested: an episode whose reply records exist but the ledger is down —
   every reply shows "Not voiced." although voices exist.
