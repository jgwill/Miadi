# Claude Opus Relationship Review Brief

You are one equal reviewer in a two-agent consensus process for a new chapter inside Miadi Chronicle Episode 040.

## Desired result

Recommend the **smallest respectful set of Chronicle episode nodes** that should relate to Episode 040 for the narrative movement: *the House of Orchestration attempts to conduct, and the conductor learns to hear the whole orchestra*.

Kherix has supplied a candidate proposal in `kherix-proposal.json`. You have equal authority to:

- accept a candidate;
- reject it as indirect, redundant, or premature;
- revise its relationship or Medicine Wheel direction;
- add a missing Chronicle episode when direct source evidence makes it necessary.

Do not optimize for agreement. The final consensus will be the explicit intersection after differences are recorded.

## Sources to inspect

1. `/srv/miadi/episodes/miadi-chronicle/2026-05-04-episode-001-the-portal-and-the-tree/chapter-01-script.md`
2. `/srv/miadi/episodes/miadi-chronicle/2026-05-11-episode-011-tushell-portal-of-knowledge-miadi-house-of-orchestration/README.md`
3. `/srv/miadi/episodes/miadi-chronicle/2026-06-08-episode-040-portal-knowledge-branch-map/episode.yaml`
4. `/srv/miadi/episodes/miadi-chronicle/2026-06-08-episode-040-portal-knowledge-branch-map/branches/040--conduction-orchestration-compression/related-episodes.md`
5. `/srv/miadi/episodes/miadi-chronicle/2026-07-23-episode-296-the-conductor-learns-to-hear-the-whole-orchestra/README.md`
6. `/srv/miadi/episodes/miadi-chronicle/2026-07-23-episode-296-the-conductor-learns-to-hear-the-whole-orchestra/RELATIONAL-MAP.md`
7. `/srv/miadi/episodes/miadi-chronicle/2026-07-23-episode-296-the-conductor-learns-to-hear-the-whole-orchestra/SOURCE-LEDGER.md`
8. `kherix-proposal.json`

Read other candidate episode files only when needed to verify or reject a relationship.

## Boundaries

- Work only in `/a/ws/jgwill/Miadi/480-hermes-conductor-hardening/.kherix/episode-040-consensus/`.
- Do not edit the Chronicle.
- Do not run Git commands.
- Do not register Medicine Wheel nodes or edges.
- Do not expand this into a new architecture.
- Distinguish achieved evidence from open intentions.
- The authoritative Chronicle Medicine Wheel endpoint is `http://127.0.0.1:8040`, tunneled to the service on Guillaume's Android device Iles. Do not use another port.

## Required output

Create `claude-recommendation.json` with this shape:

```json
{
  "reviewer": "claude-opus",
  "recommended_nodes": [
    {
      "episode": 40,
      "path": "...",
      "role": "...",
      "relation_to_040": "...",
      "direction": "east|south|west|north|center",
      "confidence": 0.0
    }
  ],
  "accepted_from_kherix": [40],
  "revised_from_kherix": [{"episode": 0, "change": "..."}],
  "rejected_from_kherix": [{"episode": 0, "reason": "..."}],
  "added_by_claude": [{"episode": 0, "reason": "..."}],
  "chapter_hinge": "one sentence",
  "open_truths": ["..."]
}
```

Keep the recommendation minimal. Every selected episode needs direct source support.
