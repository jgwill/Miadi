You are Claude Code running as the delegated Opus high-reasoning worker for the GitHub Projects / structural runtime memory orchestration pass.

Context already decomposed by miaco:
- PDE UUID: 57479e30-544f-4be9-a2ef-9ddc4dd51ad3
- PDE folder: /usr/local/src/mightyeagle-project-governance/.pde/2605090917--57479e30-544f-4be9-a2ef-9ddc4dd51ad3
- PDE markdown: /usr/local/src/mightyeagle-project-governance/.pde/2605090917--57479e30-544f-4be9-a2ef-9ddc4dd51ad3/pde-57479e30-544f-4be9-a2ef-9ddc4dd51ad3.md
- Original full prompt: /usr/local/src/mightyeagle-project-governance/prompts/260509-github-project-governance-pde.md

Your job:
1. Read the PDE markdown and original prompt first.
2. Execute the Action Stack from the PDE.
3. Produce spec/proposal markdown artifacts only. No runtime implementation.
4. Use high reasoning and be repo-grounded.

Hard constraints:
- Do not commit.
- Do not push.
- Leave changes unstaged.
- Do not implement runtime code.
- Do not delete or overwrite user work.
- Write spec/proposal markdown only.
- Prefer additive files over invasive edits.
- If editing /src/coaia-agent, /src/coaia-narrative, or /src/coaia-visualizer, only add/update rispec/proposal markdown files and keep changes clearly scoped.
- Keep uncertainty explicit; do not invent relations unsupported by source files.

Minimum required artifact:
Create a proposal markdown file in this worktree under a path that fits existing convention. If uncertain, use:
rispecs/miadi-code/miadi-agent/orchestration-proposals/260509-github-projects-structural-runtime-memory.md

The proposal must contain:
- Source ledger listing files read and how each influenced the proposal.
- Phase 1 answer: What GitHub Projects are for this ecosystem.
- Field model table: GitHub Projects custom fields as structured runtime memory.
- Boundary table: repo ownership/responsibility split.
- Mapping table: repository / issue / project / field / relation mapped to STC, PDE, RISE, MMOT, OpenClaw, Hermes, Miadi-Agent, coaia-agent, coaia-narrative, coaia-visualizer.
- Candidate repo implications for miadisabelle/hermes-project-worker, miadisabelle/Sha8al-Command-Center, miadisabelle/big-project-orchestrator after checking their local paths.
- Phase 2 visualizer proposal tied directly to jgwill/coaia-agent#18.
- Ports/env/memory/artifact conventions for coaia-agent -> coaia-narrative -> coaia-visualizer.
- First implementation slice with 3-7 concrete steps.
- Defer list.
- Chronicle seed paragraph for future miadi-chronicle.

Optional artifacts if clearly justified:
- /src/coaia-agent/rispecs/github-project-runtime-memory.spec.md
- /src/coaia-narrative/rispecs/coaia-github/project-runtime-memory-fields.spec.md
- /src/coaia-visualizer/rispecs/github-project-runtime-memory-visualization.spec.md

Vocabulary constraints:
- Use exact RISE terms: Reverse-engineer, Intent-extract, Specify, Export.
- Use Current Reality and Desired Outcome.
- Say tension, not gap.
- Prefer full repo references like jgwill/coaia-agent#18.

At the end, print:
- files created/changed
- files intentionally not changed
- git status summary
- any unresolved ambiguity
