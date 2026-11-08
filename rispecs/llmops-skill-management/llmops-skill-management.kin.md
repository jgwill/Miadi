# Skill management in LLMOps — kin

## Came from

- The production context exploration `skill-management-in-llmops-261108` (miadisabelle/chronicle-sessions#115), opened when Guillaume found the Skills beta in the Engineering project on 2026-11-08.
- His decisions the same day: the address is `miadi-skill:<domain>/…`, plugin skills are out of the first phase, the first skill is about this package, and the episode schema changes.
- The decompositions in `.pde/2611080934--e8f55059-6866-4bdc-9de6-7841182f5566/`, the follow-up nested inside it.

## We rely on

| relative | where it lives | what it asks of us |
|---|---|---|
| The three domains | `@miadi/episodic-memory-schema`, `TRACING_DOMAINS` | A skill's domain is one of these, and a fourth arrives through that list |
| The vocabulary | `foundations/tracing-provider-vocabulary/vocabulary.md` | The sixth capability is written there in this change, and the packet is released after it merges |
| Skill Management at the first provider | Langfuse, beta | Its routes and headers can change, so it stays behind one adapter |

## Relies on us

| relative | where it lives | what we owe it |
|---|---|---|
| Episodes that hold a skill | `episode.yaml`, `skills:` | An address that keeps resolving when the provider changes |
| The first skill's readers | `skills/miadi-llmops` | A skill that is true of the package |

## Walks beside

| relative | where it lives | how |
|---|---|---|
| The Capability Registry | `@miadi/relational-git-repository-mapper`, Episode 568 | It names a skill in a repository. We name a published version |
| Plugin upgrades | `jgwill/miadi-orchestration-kit` | They carry the skills inside plugins, which we leave alone |
| Agent execution tracing | exploration `agent-execution-tracing-261108` | Which runs used a skill depends on how a run is recorded |

## Holds a decision

Guillaume holds D5 (the home inside a repository, in `repository-home.spec.md`), Q8 (what may be published) and Q12 (the first write). The rest of the open questions are listed in `SPEC.md`.
