from:https://www.swarmvault.ai/
github: https://github.com/swarmclawai/swarmvault

The Local-First
Open-source knowledge graph builder and RAG knowledge base built on Andrej Karpathy's LLM Wiki pattern. Start with one command, then grow into graph navigation, review queues, context packs, task history, and automation as the vault gets more useful. Everything starts as local files: raw sources, a markdown wiki, and graph state you can inspect. Part of the SwarmClaw network.

----
INTENT
----
* It would integrate with `../swarmclaw-miadi` and continue what I experimented based on the inquiry `$MIADI_INQUIRY_DIR/deep-search--karpathy--LLM-Wiki--and--RISE-Framework--QMD-Episodic--implication--2604210620--c08d048c-8710-439f-b1a2-542d3ed39df5` `miadisabelle/Etuaptmumk-RSM#195`

----
EXPLORATION (2026-09-20)
----
* `demo/` rebuilds one SwarmVault vault over three layers: wiki (`/workspace/wikis/Miadi`), inquiry (`$MIADI_INQUIRY_DIR`, #195 and #196 deep-searches) and chronicle (`$MIADI_CHRONICLE_ROOT`, 12 episodes that carry `inquiry/weave.yaml`).
* `demo/sources.txt` is the source list, `demo/build.sh` ingests and compiles into `test-it/`, and `demo/queries.sh` asks the cross-layer questions. `demo/README.md` has the steps and findings.
* `test-it/` is the local vault (viewer on port 4123). It is rebuilt from the sources and is not committed.
* SwarmVault is being evaluated here as the retrieval layer of `Knowledge-Layers.md`. It does not replace the provenance, spec or wiki layers.
