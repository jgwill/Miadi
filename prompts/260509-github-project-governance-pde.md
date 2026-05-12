# Prompt: GitHub Projects as Structural Runtime Memory for Miadi / COAIA / OpenClaw

We are working from /usr/local/src/mightyeagle-project-governance, a git worktree branched from /usr/local/src/mightyeagle current branch feat/miadi-agent-runtime-250-gaia at commit 3200fd8.

Desired outcome:
Create a grounded conceptual proposal, and where safe spec-only rispec upgrades, for the next stage where GitHub Projects become a cross-repository structural-tension coordination surface for Miadi-Agent / OpenClaw / Hermes / COAIA.

Core question:
"What are GitHub Projects for us?"

Use this conceptual vocabulary as source material, not as final answer:
- Repository = where implementation physically occurs.
- Issue = atomic creative/execution tension.
- Project = perspective / orchestration lens.
- Custom fields = structured runtime memory / runtime state projections.
- Relations = structural dynamics between tensions.
- GitHub Projects are not just kanban boards; they become structural-tension coordination surfaces, cross-repository runtime memory, telescoping navigation layers, multi-perspective evaluation spaces, and runtime-neutral orchestration surfaces.

Primary source artifacts to study:
1. /usr/local/src/output/260509085755.txt
   - Captured from the Echolune ChatGPT thread: https://chatgpt.com/g/g-67ddd19aec688191ad608e43d4be6936-echolune/c/69ff1eeb-b7a0-83ea-aa69-1ceb200a94cb
   - Treat it as a conceptual source ledger input, not authoritative final architecture.
2. /workspace/repos/miadisabelle/workspace-openclaw/study-notes/openclaw-model-routing-85Q9htV2CBE/
   - Especially README.md, launch-manifest.md, model-routing-matrix.md, plugin-gap-contracts.md, delegation-status.md, source-ledger-template.md, codex-delegation-readiness-review-2026-05-08/*, and results/deep-research-report* if relevant.
3. /usr/local/src/__tmp_repos_for_project-worker-and-more-for-miadi.txt
   - Shows candidate repositories: miadisabelle/hermes-project-worker, miadisabelle/Sha8al-Command-Center, miadisabelle/big-project-orchestrator.
   - Study their local paths if present under /workspace/repos/miadisabelle/ and reason about their possible implications.
4. /src/coaia-narrative/rispecs/
   - Especially structural_tension_chart_creation.spec.md, telescoping_hierarchical_advancement.spec.md, relation-to-mcp-structural-thinking.kin.md, schema-evolution-and-ecosystem-metadata.spec.md, mmot_evaluation_loop.spec.md, and /src/coaia-narrative/rispecs/coaia-github/README.md.
5. /src/coaia-agent/rispecs/
   - Especially visualizer-planning-narrative-flow.spec.md, pde-stc-session-lifecycle.spec.md, coaia-package-consumption.spec.md, medicine-wheel-governance.spec.md, prompt-skill-runtime.spec.md, relation-to-mcp-structural-thinking.kin.md.
6. /src/coaia-visualizer/rispecs/ if present.
7. /workspace/repos/jgwill/llms-txt/llms-rise-framework.txt
   - RISE = Reverse-engineer -> Intent-extract -> Specify -> Export.
   - Use creative orientation: desired outcomes/current reality/structural tension/natural progression.
8. /workspace/repos/jgwill/llms-txt/llms-kinship-hub-system.md
   - Use kinship hub principles when defining repository boundaries, responsibilities, and relations.
9. GitHub issue jgwill/coaia-agent#18:
   - Title: [Feature]: coaia-narrative and coaia-visualizer container #15 integration
   - URL: https://github.com/jgwill/coaia-agent/issues/18
   - Body summary: coaia-agent runtime needs coaia-narrative and coaia-visualizer installed; expose visualizer ports 4421:4321 and 4422:4422; launch coaia-visualizer with -p 4422 -M <memory jsonl>; alternative env COAIAN_MF, COAIAV_PORT, COAIAV_AUDIO_DIR; possibly start visualizer automatically for desired outcome of coaia-agent as a service.

Important architectural stance:
- The miadi-agent runtime implied by this study can be composed of OpenClaw, not only hermes-agent.
- coaia-agent may become the first concrete runtime we need for the structural tension chart, because coaia-narrative/rispecs already propose GitHub project custom fields and visualization support.
- Work should prepare the system to implement soon, but this pass is allowed to remain conceptual/spec-only.
- Favor repo-grounded recommendations over broad conceptual fluff.

Phase 1 task:
Study the sources and produce a concise but high-quality proposal answering:
- What GitHub Projects are for this ecosystem.
- What custom fields should represent as structured runtime memory.
- How repository / issue / project / field / relation map to STC, PDE, RISE, MMOT, OpenClaw, Hermes, Miadi-Agent, coaia-agent, coaia-narrative, and coaia-visualizer.
- Which of hermes-project-worker, Sha8al-Command-Center, and big-project-orchestrator matter, and how they might divide responsibilities.
- What should be implemented first versus deferred.

Phase 2 task:
Put attention on jgwill/coaia-agent#18 and derive the visual layer proposal:
- What /src/coaia-visualizer/rispecs/ needs so GitHub Project custom fields and STC runtime memory can be rendered visually.
- How coaia-agent should launch or connect to coaia-narrative and coaia-visualizer without making the runtime boundary muddy.
- What ports, env vars, memory paths, and artifact conventions should be specified.
- How the visualizer should represent project lenses, issue nodes, custom fields, relations, and STC/narrative progression.

Allowed write scope:
- Preferred: create or update spec/proposal markdown files only.
- In the mightyeagle worktree: write under rispecs/miadi-code/miadi-agent/ or a clearly named orchestration/proposals path if that is the existing convention.
- In /src/coaia-agent/rispecs, /src/coaia-narrative/rispecs/coaia-github, and /src/coaia-visualizer/rispecs: only edit or add rispec/proposal markdown files if the need is clear and you can keep it spec-only.
- Do not implement runtime code in this pass.
- Do not commit or push. Leave changes unstaged.

Required output artifacts:
1. A source-ledger section listing the files read and how each influenced the proposal.
2. A recommended first implementation slice with 3-7 concrete steps.
3. A field model table for GitHub Projects as structured runtime memory.
4. A boundary table showing which repo owns which responsibility.
5. A visualizer proposal tied directly to jgwill/coaia-agent#18.
6. A short "chronicle seed" paragraph suitable for a future miadi-chronicle once the orchestration stabilizes.

Quality constraints:
- Use exact RISE terms from llms-rise-framework: Reverse-engineer, Intent-extract, Specify, Export.
- Say "Current Reality" and "Desired Outcome"; do not invent synonyms like "Current Structural Reality".
- Use "tension" not "gap".
- Prefer full repo references like jgwill/coaia-agent#18.
- Preserve uncertainty explicitly; do not invent relations that the source files do not support.
- Keep implementation recommendations small enough to become issues/PDEs soon.
