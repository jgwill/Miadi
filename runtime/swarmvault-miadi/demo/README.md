# SwarmVault demo: one queryable vault over wiki, inquiry and chronicle

This folder rebuilds a SwarmVault vault from three Miadi knowledge layers and runs a
set of questions that cross them. It is the working material for evaluating SwarmVault
as the retrieval layer named in `/workspace/wikis/Miadi/Knowledge-Layers.md`.

| layer | root | what is imported |
|---|---|---|
| Wiki | `$MIADI_WIKIS_DIR` (`/workspace/wikis`) | 4 pages: Home, Knowledge Layers, Wiki Knowledge Handling, Promotion Lifecycle |
| Inquiry | `$MIADI_INQUIRY_DIR` (`/a/src/IAIP/prototypes/artefacts`) | 7 files from miadisabelle/Etuaptmumk-RSM#195 (Karpathy LLM Wiki) and miadisabelle/Etuaptmumk-RSM#196 (CTXL) |
| Chronicle | `$MIADI_CHRONICLE_ROOT` (`/srv/miadi/episodes/miadi-chronicle`) | 12 episodes that carry `inquiry/weave.yaml`, with their woven inquiry folders |

The exact list is `sources.txt`. The vault itself (`../test-it/`) is not committed: it
copies episode and inquiry text, and `build.sh` recreates it from the sources.

## Run it

```bash
cd runtime/swarmvault-miadi
demo/build.sh                 # init if needed, ingest sources.txt, compile
demo/queries.sh               # ask the demo questions, list the pages that answered
cd test-it && swarmvault graph serve   # viewer, port 4123 (swarmvault.config.json)
```

`build.sh` is safe to re-run. Unchanged sources are skipped.

## Things to show

1. **Cross-layer question.** `swarmvault query "How does the Karpathy LLM wiki pattern relate to Miadi knowledge layers?"`
   ranks the Karpathy gist, the inquiry's Miadi implications and the Q1/Q2 notes together.
2. **Chronicle recall.** `swarmvault query "What did we learn about reachable versus done?"`
   lists episode 324's findings and episode 323's script among the top five pages.
3. **Weave as data.** `swarmvault query "How does the chronicle relate episodes to inquiries?"`
   returns the episodes' `weave.yaml` files, so the episode↔inquiry relation is searchable.
4. **Graph.** Open `http://localhost:4123` and follow a concept such as `chronicle` or `eury`
   to the episodes and inquiries that mention it.
5. **Health.** `curl -s http://localhost:4123/api/doctor` shows source, page, node, edge and
   candidate counts.
6. **Review queue.** `swarmvault candidate list`, then `candidate promote <id>` or
   `candidate archive <id>`, is how a human decides which extracted concepts become pages.

## Findings so far (heuristic provider, no LLM)

- Retrieval across the three layers works: every demo question ranks the expected sources first.
- Answers are ranked excerpts, not written answers. A written answer needs an LLM
  provider (`swarmvault provider`).
- Concept extraction is word-frequency based. After the first 11 sources, 31 of 40 candidates
  were noise ("from", "https", "what") and were archived by hand. After adding the
  episodes the queue holds 634 candidates, and `candidate preview-scores` gives noise and
  real terms the same score, so auto-promotion cannot sort them.
- Files named `weave.yaml`, `episode.yaml` and `AGENTS.md` become pages titled `weave`,
  `episode` and `AGENTS`. A result list does not say which episode they belong to.
- The viewer reads the vault live. Ingest, compile and candidate changes show without a restart.
