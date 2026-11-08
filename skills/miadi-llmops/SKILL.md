---
name: miadi-llmops
description: "Understand and use @miadi/llmops, the layer that holds the records, instruments and assessments of language-model work. Load when reading or writing a miadi-tracing:, miadi-trace:, miadi-prompt:, miadi-score: or miadi-skill: address, when pinning a prompt version or resuming a mission from one, when deciding which domain a resource belongs to, or when a change to what this layer means needs discussing in a talking circle."
---

# @miadi/llmops

The package holds what language-model work leaves and what it runs with. It does not deploy, fine-tune or serve a model. Its service sits behind a provider, and the provider's name never appears in an address or an episode.

## The axes

Describe anything held here along these.

| axis | values |
|---|---|
| domain | `ceremony`, `creative`, `eng` |
| class | record, instrument, assessment |
| capability | tracing, prompt management, dataset management, evaluation, usage accounting, skill management |
| circle | Story, Stewardship, Engineering, Evaluation, Continuity |
| status | fact, hypothesis, envisioned, fiction |
| source | captured, given, reported, retrieved, inferred, assumed |

`source` says how a record knows what it says. `captured` was kept as it happened, and `reported` came second-hand.

## Choosing a domain

| domain | holds |
|---|---|
| `ceremony` | the research, the screenwalks, the reviews, the agents, the chronicle |
| `creative` | what is created: stories, fiction, other creative projects |
| `eng` | the engineering of the factory itself |

## Addresses

```text
miadi-tracing:<domain>/<resource>/<id>[@<v>]   canonical for trace, session, prompt, dataset, score-config
miadi-trace:<domain>/<id>                      a trace
miadi-prompt:<domain>/<name>[@<v>]             a prompt
miadi-score:<domain>/<id>                      a metric
miadi-skill:<domain>/<name>[@<v>]              a skill, its own canonical form
```

An address names the domain, the id and the version. It never names the provider. A form without a domain names nothing.

A skill is not a `miadi-tracing:` resource. `miadi-tracing:eng/skill/x` answers null.

The same skill as a repository provides it is `miadi-capability:<owner>/<repo>/skill/<name>`. That names the files. `miadi-skill:` names a published version.

```bash
llmops address miadi-prompt:eng/some-prompt@2 miadi-skill:eng/miadi-llmops
llmops rehydrate --domain ceremony --mission some-prompt.v2
```

Run `npx @miadi/llmops` when the command is not on the PATH. One JSON line answers for each address, and an address that names nothing exits 1. `miadi-skill:` needs `@miadi/llmops` 0.4.0 or later.

## In code

```js
import { parseAddress, parseSkillAddress, resolveSessionRef, isCreativeReady } from "@miadi/llmops"
import { fromMiadiRun, readMissionRecords } from "@miadi/llmops/missions"
```

- `createLlmopsService()` answers metadata only: names, versions, labels, sessions, counts. A key, a prompt body, or a trace's input and output never cross it. A host that needs a body reads the provider directly, on purpose.
- A mission is `<prompt-name>.v<N>`. A prompt that is not pinned to a version cannot resume a session.
- Prompt versions carry labels. `creative-ready` marks a `ceremony` prompt version ready to steer the Author's Desk. A label can be moved back, and the prompt stays in its domain.
- An episode's manifest can record a skill under `skills:`, read by `readEpisodeSkills` in `@miadi/episodic-memory-schema`, with the relation `uses`, `revises`, `brings-into-being` or `discusses`. No door or room shows that holding yet.

## Evolving this skill

This skill is revised by the people and agents who use it.

1. When it turns out wrong or incomplete, change it in that session, in the same commit as the package change if there is one.
2. Write what was measured as fact. Label what is proposed.
3. A change to what the layer means, such as a new domain, capability, resource or address form, goes to a talking circle before it is written here as settled. Write down who decided and when.
4. Keep the names of people and hosts out of this file, because a published skill leaves the repository.
5. Keep no version line in the frontmatter. The published version is the version.

Publishing this skill and keeping it in step with the repository are specified in `rispecs/llmops-skill-management/SPEC.md`. That cycle does not exist yet.
