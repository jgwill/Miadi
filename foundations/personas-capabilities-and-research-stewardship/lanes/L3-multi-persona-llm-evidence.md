# L3. Multi-persona LLM evidence

Lane L3, opened 2026-11-22. Scope: what persona or role assignment changes in LLM agents and multi-agent research. Study codes S1 to S17 and finding codes F1 to F8 are stable.

## 1. Studies

| code | study | venue, year | what the persona or role does | what was measured | result | limits |
|---|---|---|---|---|---|---|
| S1 | CAMEL (Li et al.) | NeurIPS 2023 | Two agents (AI user, AI assistant) get roles and a task from an inception prompt and talk until termination | 100 tasks per dataset. Human votes (453, AI Society only) and a GPT-4 judge against single-shot gpt-3.5-turbo | CAMEL won 76.3% human, 73.0% GPT-4 (AI Society), 76.0% GPT-4 (Code) | Multi-turn dialogue (GPT-4 summarized) against one shot: roles and extra compute are not separated. Role flipping, flake replies and loops seen, not counted |
| S2 | MetaGPT (Hong et al.) | ICLR 2024 | Five roles pass structured documents under SOPs | HumanEval, MBPP, SoftwareDev (7 of 70 tasks), role ablation | Pass@1 85.9 and 87.7. Engineer alone: executability 1.0, revisions 10. Four roles: 4.0 and 2.5, expense $0.915 to $1.385 | Roles also add documents and steps, so persona and process are confounded. Small samples, no variance |
| S3 | ChatDev (Qian et al.) | ACL 2024 | Role-prompted agents (CEO, CTO, programmer, reviewer, tester) in a chat chain | Completeness, executability, consistency, quality on authors' SRDD tasks. Ablation | Quality 0.3953 against 0.1523 (MetaGPT). Roles removed from system prompts: executability 0.88 to 0.58, quality to 0.2212 | Authors' composite metric and dataset. 22,949 tokens and 148 s against 7,182 and 15.6 s for GPT-Engineer |
| S4 | Solo Performance Prompting (Wang et al.) | NAACL 2024 | One model names and speaks as task-specific personas in one prompt | Trivia Creative Writing, Codenames, Logic Grid, mainly GPT-4 | 79.9 against 74.6 standard (Trivia N=5), 68.3 against 57.7 (Logic). Fixed personas worse, detailed profiles no better. No gain on GPT-3.5 or Llama2-13b | Three tasks. Authors say the share due to the persona itself is unclear |
| S5 | STORM (Shao et al.) | NAACL 2024 | Questions guided by perspectives found in related articles, in simulated writer-expert talks | FreshWiki. Automatic outline recall, LLM rubric. 10 Wikipedia editors, 20 article pairs | Unique references 99.83 full, 54.36 without perspectives, 39.56 without conversation. GPT-4 heading recall 92.73 against 92.39 without perspectives. Editors preferred STORM 26 to 14 | Recall gain from perspectives is small, no significance reported for it. Verifiability not better (3.80 against 3.85) |
| S6 | Co-STORM (Jiang et al.) | EMNLP 2024 | Perspective experts plus a moderator that asks from unused information | WildSeek (100 pairs), simulated users, 20 participants | Depth/Novelty: no moderator 3.41/2.89, one expert plus moderator 3.77/2.93, full 3.77/3.05. 70% preferred it to a search engine, 78% to a RAG chatbot | Ablations carry no significance marks. LLM-graded. Higher latency |
| S7 | Multiagent debate (Du et al.) | ICML 2024 (arXiv v1 read) | Copies of one model answer, read each other, revise over rounds | Arithmetic, GSM8K, chess, biographies, MMLU, ChatGPT, 3 agents, 2 rounds | Single against debate: 67.0 to 81.8, 77.0 to 85.0, 66.0 to 73.8, 63.9 to 71.1. Persona-initialized agents on MMLU 71.1 to 74.2 | Costly. Agreed answers can be wrong and confidently affirmed. Persona result is one remark, no variance |
| S8 | Zheng et al., "Helpful Assistant" | Findings of EMNLP 2024 | System-prompt persona against none | 162 roles, 2,410 MMLU questions, six models, four families | No improvement over control. Most personas not significant. In-domain coefficient 0.004. Best-persona-per-question helps, classifiers about random | Multiple choice only, open models only |
| S9 | Tseng et al., survey | Findings of EMNLP 2024 | Splits role-playing from personalization | Taxonomy | States it gives no performance comparison. Cites inconsistent personality and bias | Secondary |
| S10 | Chen et al., survey | TMLR 2024 | Demographic, character, individualized personas | Taxonomy and risks | Names toxicity, bias, character hallucination | Secondary, no pooled effect |
| S11 | Li et al., instruction drift | COLM 2024 | Two chatbots under system prompts talk | Stability, 200 self-chats, LLaMA2-chat-70B, gpt-3.5-turbo-16k | Significant drift within eight rounds. Attention decay implicated | Simulated chats, not research work |
| S12 | Anthropic, multi-agent research system | Engineering post, 2025-06-13 | Lead spawns subagents briefed with objective, output format, tools, boundaries. No personas | About 20 queries, BrowseComp variance, token counts | 90.2% over single-agent Opus 4. Tokens explain 80% of BrowseComp variance. 4x tokens for agents, 15x for multi-agent | Eval size, variance and data unreleased. Failures anecdotal |
| S13 | Gupta et al. | ICLR 2024 | Socio-demographic personas on reasoning | 24 datasets, 4 LLMs, 19 personas | ChatGPT-3.5: 80% of personas biased, drops over 70% on some sets | Abstract only |
| S14 | Hu and Collier | ACL 2024 | Persona variables to simulate annotators | Subjective NLP datasets | Under 10% of variance explained, modest gains | Abstract only |
| S15 | Kong et al. | NAACL 2024 | Role-play prompt for zero-shot reasoning | 12 benchmarks | ChatGPT AQuA 53.5 to 63.8 | Abstract only, authors' prompts |
| S16 | Cemri et al., MAST | arXiv 2025 | Failure taxonomy | 1,600+ traces, 7 frameworks | 14 modes in three groups: design, inter-agent misalignment, verification | Abstract only, preprint |
| S17 | Smit et al. | arXiv 2023 | Debate protocols incl. Multi-Persona | Cost, time, accuracy | Debate not reliably better than self-consistency. Tuning helps | Abstract only |

## 2. Canonical concepts

- **Persona**: identity and voice. **Role**: a responsibility with procedure and outputs. The studies use "role" for both.
- **Inception prompt** (S1), **SOP** (S2), **chat chain** (S3): structure that fixes who produces what.
- **Perspective-guided questioning** (S5): different angles generate different questions, which retrieve different sources.
- **Moderator** (S6): a role defined by a function over shared state.
- **Instruction drift** (S11): a system prompt loses effect in long dialogs.

## 3. Key findings

- **F1. Persona text alone does not reliably raise accuracy.** S8 found no gain across 162 roles. S13 found drops. S14 found modest effects. Against this, S15 and S4 report gains, and S4 only on GPT-4.
- **F2. Where roles helped, they carried procedure.** In S3, removing roles cut executability from 0.88 to 0.58, and the role text carried behaviour ("careful reviewer for bug detection"). S2 and S12 gain from structure and briefs.
- **F3. Perspectives widen sources more than they raise recall.** S5: unique references nearly doubled, while heading recall moved under 2 points and entity recall 0.4 to 3.2. S6: the moderator mattered more than the number of experts.
- **F4. Evidence is against personas as a coverage mechanism.** S8, S13, S14, S5 (recall) and S6 (one expert suffices). No study in this lane tests several personas covering a fixed contract.
- **F5. Debate helps accuracy on checkable tasks, with caveats.** S7 gains are large with identical prompts. S17 finds no reliable edge over self-consistency. S7 reports confident wrong consensus.
- **F6. Cost and compute confound most gains.** S12: token use explains most variance and multi-agent costs 15x. S1 and S3 compare against single shots.
- **F7. Consistency is not guaranteed.** S11 drift in eight rounds. S1 role flipping. S10 character hallucination.
- **F8. Multi-agent failures are catalogued as design, misalignment and verification problems** (S16). S12 saw duplicated work from vague briefs.

## 4. Cautions

- Settings are code, MMLU, trivia and wiki writing, not research packets.
- Models are mostly 2023 to 2024 (GPT-3.5, GPT-4, Llama2, Qwen2.5). S12 is the only study here that uses Claude models.
- Judges are often LLMs (S1, S5, S6, S12). Several ablations have no significance test (S5, S6).
- S7 was read in its v1 text. S13 to S17 were read as abstracts.
- S9 and S10 measure nothing.

## 5. Implications for several personas holding stewardship

- **I1. Put responsibilities in checklists with named outputs and acceptance rules.** F2 supports procedure, F1 gives no support for voice.
- **I2. Keep voice for human-facing text.** No evidence says voice improves rigor. Run it after verification (inference from F1).
- **I3. Brief each lane with objective, output format, tools and boundaries** (S12), so lanes do not duplicate.
- **I4. Use independent lanes for coverage, a gap-finding steward for unused information** (S6), and targeted cross-checks for claims. Debate is for checkable claims, not breadth (F5).
- **I5. Re-issue the checklist at each phase** and keep exchanges short (F7).
- **I6. Test against a persona-free control at equal token budget** on about 20 real queries (S12), scoring contract items covered.
- **I7. Expect cost growth** (F6) and check the current model, since S4 found effects only on the strongest model.

## 6. Sources

All opened 2026-11-22 by this lane. Verified true means the page or text was opened. arXiv pages are `https://arxiv.org/abs/<id>`.

| code | id or DOI | URL | depth | verified |
|---|---|---|---|---|
| S1 | arXiv 2303.17760 | https://arxiv.org/abs/2303.17760 | full text | true |
| S2 | arXiv 2308.00352 | https://arxiv.org/abs/2308.00352 | full text | true |
| S3 | arXiv 2307.07924 | https://arxiv.org/abs/2307.07924 | full text | true |
| S4 | arXiv 2307.05300 | https://arxiv.org/abs/2307.05300 | full text | true |
| S5 | arXiv 2402.14207 | https://arxiv.org/abs/2402.14207 | full text | true |
| S6 | arXiv 2408.15232 | https://arxiv.org/abs/2408.15232 | full text | true |
| S7 | arXiv 2305.14325, PMLR v235 | https://proceedings.mlr.press/v235/du24e.html | full text (v1) | true |
| S8 | arXiv 2311.10054 | https://arxiv.org/abs/2311.10054 | full text | true |
| S9 | arXiv 2406.01171 | https://arxiv.org/abs/2406.01171 | full text | true |
| S10 | arXiv 2404.18231 | https://arxiv.org/abs/2404.18231 | partial text | true |
| S11 | arXiv 2402.10962 | https://arxiv.org/abs/2402.10962 | partial text | true |
| S12 | none | https://www.anthropic.com/engineering/multi-agent-research-system | full post | true |
| S13 | arXiv 2311.04892 | https://arxiv.org/abs/2311.04892 | abstract | true |
| S14 | arXiv 2402.10811 | https://arxiv.org/abs/2402.10811 | abstract | true |
| S15 | arXiv 2308.07702 | https://arxiv.org/abs/2308.07702 | abstract | true |
| S16 | arXiv 2503.13657 | https://arxiv.org/abs/2503.13657 | abstract | true |
| S17 | arXiv 2311.17371 | https://arxiv.org/abs/2311.17371 | abstract | true |
