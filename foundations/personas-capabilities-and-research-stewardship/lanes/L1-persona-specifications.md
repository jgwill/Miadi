# L1: Persona and agent definition specifications

Opened 2026-11-22. Scope: how each specification divides an agent into layers. Role theory, access control, persona-prompting evidence and research-method revision belong to other lanes. I did not read the factory's `personas.json`, `capabilities.json` or `modes.json`, so section 5 reasons from the specifications only.

## 1. Specifications compared

| Name | Layers it separates | Carries capability or permission | Maintainer | Version / date | Adoption | Licence | Source |
|---|---|---|---|---|---|---|---|
| OpenPersona | Soul (identity, aesthetic, character), Body (runtime, appearance, interface), Faculty, Skill. Cross-cutting: evolution, economy, vitality, social, rhythm | `allowedTools` on faculty and skill, skill `trust` level, `evolution.influenceBoundary` (default reject), `body.runtime.credentials` and `resources` | acnlabs, one contributor listed (285 of 324 commits) | v0.22.0, 2026-07-19 | 61 stars, 7 forks | MIT | https://github.com/acnlabs/openpersona |
| persona-json | Slices: identity (required), voice, personality, branding, capabilities, knowledge | `capabilities.permissions` flags (`canAccessWeb`, `canExecuteCode`, `canAccessFiles`, `canLearn`), `tools` profile per channel (`none` to `full`), `integrations` (mcp, api) | Omni LLC, one contributor | No version field, no tags, no releases. Last push 2026-11-10 | 3 stars, 7 commits | Apache-2.0 (changed from MIT 2026-03-12) | https://github.com/omnidotdev/persona-json |
| A2A AgentCard | Card identity, `capabilities` (protocol features), `skills`, interfaces, security | `skills[]` (id, name, description, tags, examples, per-skill `security_requirements`), `security_schemes` | A2A project, Linux Foundation, contributed by Google | Spec 1.0.0, release v1.0.1 2026-05-28 | 26.6k stars | Apache-2.0 | https://github.com/a2aproject/A2A |
| Agent Skills | One folder per skill: `SKILL.md` frontmatter and body, `scripts/`, `references/`, `assets/` | Whole format is capability. `allowed-tools` (experimental) | agentskills org, originated at Anthropic, LF-style governance adopted 2026-11-04 | Repo created 2025-12-16, no releases | 27.5k stars | Apache-2.0, docs CC-BY-4.0 | https://github.com/agentskills/agentskills |
| Character Card V2 | One flat persona: description, personality, scenario, first_mes, mes_example, system_prompt, post_history_instructions, character_book, `extensions` | None. `extensions` is the open slot | Community, malfoyslastname | `chara_card_v2`, 2023-05, last push 2023-06-22 | 203 stars on the spec repo | None declared | https://github.com/malfoyslastname/character-card-spec-v2 |
| Character Card V3 | V2 fields plus `assets`, `nickname`, `group_only_greetings`, embedded as PNG chunk `ccv3` or `.charx` zip | None | kwaroran (RisuAI author) | `chara_card_v3` 3.0, last push 2024-07-20 | 116 stars. SillyTavern (35.9k stars) has V3 parser code | MIT | https://github.com/kwaroran/character-card-spec-v3 |
| Letta memory blocks and Agent File | Blocks (`label`, `description`, `value`, `limit`, `read_only`), standard labels `persona` and `human`. `.af` bundles system prompt, blocks, tools, LLM settings | `read_only` on a block. Tool rules in `.af` | Letta (letta-ai) | letta 0.16.8, 2026-05-14 | letta 25.5k stars. agent-file 1.2k | Apache-2.0 | https://docs.letta.com/guides/core-concepts/memory/memory-blocks |
| CrewAI Agent | `role`, `goal`, `backstory` (required), llm, tools, knowledge | `tools`, `allow_delegation`, `allow_code_execution`, `code_execution_mode` (safe or unsafe), `max_iter`, `max_rpm` | CrewAI Inc | 1.15.44, 2026-11-19 | 61.2k stars | MIT | https://github.com/crewAIInc/crewAI |
| OpenAI Agents SDK | `name`, `instructions`, `handoff_description`, model, `model_settings` | `tools`, `mcp_servers`, `handoffs`, `input_guardrails`, `output_guardrails` | OpenAI | v0.25.0 stable 2026-11-18. Latest tag v1.0.0-alpha.1 (pre-release) | 30.8k stars (Python) | MIT | https://github.com/openai/openai-agents-python |
| M365 Copilot declarative agent | `name`, `description`, `instructions` (required), conversation starters | `capabilities[]` (12 types, scoped by site, item, mailbox), `actions[]` (API plugins), `worker_agents`, `user_overrides` | Microsoft | Schema v1.6 page. v1.9 is latest. Page updated 2026-11-16 | Not measured | Not stated on the page (unverified) | https://learn.microsoft.com/en-us/microsoft-365-copilot/extensibility/declarative-agent-manifest-1.6 |
| Claude Code subagent | Markdown file: frontmatter plus body as system prompt | `tools`, `disallowedTools`, `permissionMode`, `skills`, `mcpServers`, `hooks`, `memory` | Anthropic | Docs read 2026-11-22 | Not measured | Not stated | https://code.claude.com/docs/en/sub-agents |
| Open Agent Specification | Agents and Flows as declarative components, JSON or YAML | Tools and components (README only, schema not read) | Oracle | agent-spec-26.3.1, 2026-09-11 | 452 stars | Apache-2.0 | https://github.com/oracle/agent-spec |
| OASF | `record` annotated with `skills`, `domains`, `modules` | Skills and domains taxonomy, extensible modules | AGNTCY | v1.1.0, 2026-07-10 | 345 stars | Apache-2.0 | https://github.com/agntcy/oasf |

## 2. Concepts that recur

- C1 Identity descriptor: id, name, short description. Present in every specification except Letta blocks, which use `label`.
- C2 Voice and character text kept apart from capability: `soul.character`, `personality`, CCv2 fields, Letta `persona` block, CrewAI `backstory`.
- C3 Capability as a named unit, referenced from the agent: skill (A2A, Agent Skills, OpenPersona), capability (persona-json, M365), tool (all frameworks).
- C4 A description written for routing: A2A skill `description` and `tags`, Agent Skills `description` ("what and when"), OpenAI `handoff_description`, subagent `description`.
- C5 Scoping by allow-list: persona-json permissions, OpenPersona `allowedTools`, A2A per-skill security, M365 scoped capabilities, subagent `tools`.
- C6 Delegation between agents: OpenAI `handoffs`, CrewAI `allow_delegation`, M365 `worker_agents`.
- C7 Mutable state kept apart from the definition: OpenPersona `state.json`, Letta blocks.
- C8 Runtime binding as its own section: OpenPersona `body.runtime`, persona-json `voice`, A2A interfaces, `model` fields.

## 3. Key findings

- F1 Layers are field groups in one document, not separate artefacts. The exceptions are Agent Skills (a folder per capability), OpenPersona (faculties and skills resolved by name or `install`), and M365 (actions point to a plugin manifest file).
- F2 No specification models responsibility or an assignment of capability to an agent. The nearest items are free-text: CrewAI `role` and `goal`, and OpenPersona `identity.role` (a relationship label such as companion or mentor).
- F3 The two governed standards describe capability and say nothing of persona. A2A (Linux Foundation) lists `skills` per agent. Agent Skills defines a portable capability folder. Both are Apache-2.0 with version history.
- F4 The two named sources are early-stage. persona-json has 7 commits, no releases and a README that lists 5 slices while the root schema references 6. OpenPersona has one listed contributor and restructured its input schema at v0.17.
- F5 persona-json is the only persona format with explicit permission flags and per-channel tool profiles. OpenPersona instead bounds change: `immutableTraits`, `influenceBoundary` with `defaultPolicy: reject`, and a shared constitution that persona `boundaries` may tighten but not loosen.
- F6 Character Card V2 and V3 are the most deployed persona-only formats. They are frozen since 2023 and 2024 and have no capability layer.
- F7 Frameworks (CrewAI, OpenAI, Claude Code, M365) converge on one minimum: name, routing description, instructions, tools, model, delegation.

## 4. Cautions

- R1 OpenPersona bundles economy, wallet identity (ERC-8004) and an OpenClaw integration with the layer model. Soul Evolution is labelled experimental. The roadmap file is partly in Chinese.
- R2 persona-json is a schema, not a governed standard. Its `$id` host `persona.omni.dev` was not opened, so whether it resolves is unverified.
- R3 "Capabilities" means different things: protocol features in A2A (`streaming`, `push_notifications`), permission flags in persona-json, retrieval sources in M365. Do not merge them by name.
- R4 M365 scopes by omission: leaving out `sites` or `items_by_url` grants access to everything. Treat as the default-open counter-example.
- R5 Agent Skills `allowed-tools` is marked experimental. The client count at agentskills.io is unverified because the showcase list did not render.
- R6 Claude Code ignores unknown frontmatter fields without error, and plugin subagents ignore `permissionMode`, `hooks` and `mcpServers`. A permission written there can be silently dropped.
- R7 OpenAI Agents SDK 1.0 is alpha. Oracle Agent Spec and OASF were checked at README level only.
- R8 Star counts measure attention. They are not evidence of schema quality.

## 5. Engineering implications

Assumption: the three 2025 files mix identity, abilities and situational behaviour. Confirm against the files.

- E1 Define three records linked by id: Persona (C1, C2, C8), Capability (C3, C4), and Assignment (persona id, capability id, scope, permissions). F2 shows no specification supplies Assignment, so the factory must design it. Lane L2 covers the role-theory input.
- E2 Resolve capabilities by reference with a fallback chain, as OpenPersona does: local definition, then inline fields, then external `install` source. A persona then never embeds a capability body.
- E3 Default-deny permissions (R4, F5). Store the grant on the Assignment, not on the Capability.
- E4 Treat a mode as an override layer on a persona: persona-json `guidelines.voice` and `guidelines.text`, CCv2 `post_history_instructions`, M365 `behavior_overrides`. A mode is then not a second persona.
- E5 Write each capability description as "what it does and when to use it" (Agent Skills rule). A stewardship role becomes a named bundle of capabilities. Coverage of the research contract is a union query: all required capabilities appear in at least one persona's assignments. This is a design proposal, not something a specification provides.
- E6 Export, do not adopt. Capability to an Agent Skills folder. Persona to an A2A AgentCard (`skills` from its assignments) and a Claude Code `.claude/agents/*.md` file with `skills:` and `tools:`. Optionally emit persona-json for the identity, voice and personality slices.
- E7 Add `spec` and `spec_version` fields (CCv2, M365 and A2A all carry one). persona-json has none.
- E8 Keep memory and evolution state outside the persona definition (C7). The definition stays versioned and reviewable.

## 6. Sources

| ID | URL | Opened | Verified |
|---|---|---|---|
| S1 | https://github.com/acnlabs/openpersona (README, 5 layer specs, input schema, CHANGELOG, API metadata) | 2026-11-22 | true |
| S2 | https://github.com/omnidotdev/persona-json (README, all schemas, examples, commits, licence) | 2026-11-22 | true |
| S3 | https://github.com/a2aproject/A2A (`specification/a2a.proto`, README, docs, releases) | 2026-11-22 | true |
| S4 | https://github.com/agentskills/agentskills (specification, GOVERNANCE, MAINTAINERS, licence) | 2026-11-22 | true |
| S5 | https://agentskills.io (overview. Client list did not render) | 2026-11-22 | true, partial |
| S6 | https://github.com/malfoyslastname/character-card-spec-v2 (`spec_v2.md`) | 2026-11-22 | true |
| S7 | https://github.com/kwaroran/character-card-spec-v3 (`SPEC_V3.md`) | 2026-11-22 | true |
| S8 | https://docs.letta.com/guides/core-concepts/memory/memory-blocks | 2026-11-22 | true |
| S9 | https://github.com/letta-ai/letta (metadata, releases only) | 2026-11-22 | true, partial |
| S10 | https://github.com/letta-ai/agent-file (README) | 2026-11-22 | true |
| S11 | https://github.com/crewAIInc/crewAI (`agent/core.py`, `base_agent.py`, `agents.yaml` template) | 2026-11-22 | true |
| S12 | https://github.com/openai/openai-agents-python (`src/agents/agent.py`, releases) | 2026-11-22 | true |
| S13 | https://learn.microsoft.com/en-us/microsoft-365-copilot/extensibility/declarative-agent-manifest-1.6 | 2026-11-22 | true |
| S14 | https://code.claude.com/docs/en/sub-agents (first 100,000 of 115,219 characters) | 2026-11-22 | true, partial |
| S15 | https://github.com/oracle/agent-spec (README, metadata) | 2026-11-22 | true, partial |
| S16 | https://github.com/agntcy/oasf (README, metadata) | 2026-11-22 | true, partial |
| S17 | https://github.com/SillyTavern/SillyTavern (code search hit `src/character-card-parser.js`, metadata) | 2026-11-22 | true, partial |

Not opened: npm download counts, `persona.omni.dev`, the M365 v1.9 page, the M365 schema licence, the Letta source schema files.

🌸: A persona held apart from the work it is trusted with lets the people who rely on it see who is speaking and what that voice is allowed to do.
