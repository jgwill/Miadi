# Skill management in LLMOps

What this enables: a person or an agent can say which version of a skill was published, which runs and episodes used or discussed it, and can change it in either git or the provider without copying files by hand.

Ref: jgwill/Miadi#978 (the instrument and its address), jgwill/Miadi#979 (the cycle). Exploration: miadisabelle/chronicle-sessions#115.

## Desired Outcome

A skill is an instrument of LLMOps, beside the prompt. It has an address that names a domain and no provider. Its published versions are read-only and its labels move. An episode can hold it. A system-level skill written in git and its published version stay in step.

## Current Reality

Measured on one host on 2026-11-08.

- 228 `SKILL.md` files under 171 distinct names, 25 with a version line.
- 37 are authored outside any plugin: 11 in the orchestration kit's `skills/`, 9 in `/etc/claude-code/skills`, 17 in this repository's `skills/`. `chronicle-episode` is in the kit's `skills/` and also ships in the `miadi-chronicle-episode-kit` plugin, with the same text.
- 27 of the 37 name a person, a host or a local path. 6 carry scripts.
- `@miadi/llmops` has no skill resource.
- `@miadi/relational-git-repository-mapper` already lists `skill` as a capability kind.

## Scope of the first phases

Managed skills are named one at a time, starting with `miadi-llmops`. There is no bulk import.

Skills inside a plugin are not managed. Upgrading a plugin upgrades the skills it installs. One skill across many agent types is Phase 6.

## The address

```text
miadi-skill:<domain>/<name>[@<version>]
```

- `domain` is `ceremony`, `creative` or `eng`.
- `name` is the skill's `name` frontmatter.
- `version` is the positive integer it was published as. Without one, the address names the skill.
- A label is not part of the address. An episode's entry records it.
- It is its own scheme. A `miadi-tracing:` address never names a skill, so the provider of skill management can differ from the provider of tracing.

## Holding a skill

`skills:` in `episode.yaml`, read by `readEpisodeSkills`.

| relation | meaning |
|---|---|
| `uses` | the episode's work ran with it at that version |
| `revises` | the episode's work changed it and published that version |
| `brings-into-being` | the episode's work made it |
| `discusses` | the episode holds a discussion of it, such as a talking circle |

The kind joins `EPISODE_HOLDING_KINDS` in Phase 4, because that list gives a permission per kind and there is no door yet.

## A skill and a capability

| address | names |
|---|---|
| `miadi-capability:<owner>/<repo>/skill/<name>` | the files a repository provides, at a commit |
| `miadi-skill:<domain>/<name>@<v>` | a published version |

The registry already counts a skill as a capability, so a skill in a repository needs no new kind. Phase 5 makes each address able to find the other.

## The first skill

`skills/miadi-llmops/SKILL.md` teaches a person or an agent to understand and use this package. It says how it is revised, and which changes go to a talking circle first.

## The cycle (proposed, jgwill/Miadi#979)

Git is where a skill is written, and the provider holds what was published. A skill may still be edited at the provider, and that edit returns to git.

Each repository keeps one sync record outside its skill folders, because a file inside a folder would change the skill's hash on every sync. For each managed skill it holds the address, the last agreed version, the files hash and the commit.

| repository changed since agreed | provider changed since agreed | action |
|---|---|---|
| no | no | nothing |
| yes | no | publish, update the record |
| no | yes | write the named files, commit them, push, update the record |
| yes | yes, same files | update the record |
| yes | yes, different files | stop and report both sides |

- Publishing never blocks a commit or a push. A failure is reported and retried.
- A pull commits only the skill's named files.
- `publish` reuses a version when the files have not changed, so a retry creates nothing.
- A short maintenance skill describes this cycle, written once the commands exist.

## Phases

| phase | what will exist | issue |
|---|---|---|
| 1 | The capability, the address, the episode holding, the first skill, this specification | jgwill/Miadi#978 |
| 2 | A skill provider interface, the first adapter, `llmops skill status` and `push`, the first skill published to `eng` | jgwill/Miadi#979 |
| 3 | The sync record, the repository hook, `llmops skill pull`, the maintenance skill | jgwill/Miadi#979 |
| 4 | The episode door and room hold a skill. `@miadi/reference-ui` and the terminal opener read the address | jgwill/Miadi#978 |
| 5 | A registry row and a published skill name each other. jgwill/medicine-wheel only if `@medicine-wheel/capabilities` needs a change | jgwill/Miadi#978 |
| 6 | Skills inside plugins, and one skill across many agent types | later |

## To test in Phase 2

| code | test |
|---|---|
| W8 | A skill with a script comes back with the script and its mode |
| W9 | Which agents read `.agents/skills`, where the provider's CLI installs by default |
| W10 | What the provider's Usage tab shows after a session, and on which tracing route it depends |
| W11 | Whether skills are held per project |

## Questions still open

| code | question | starting position |
|---|---|---|
| Q6 | Which domain holds a system-level skill used across domains? | `eng` for the first phases |
| Q8 | Which of the 27 skills that name a person, a host or a path may be published to a cloud provider, and are they published as they are or cleaned first? | Publish none of them until this is answered. `miadi-llmops` has none of those |
| Q10 | Which hook publishes: a local `pre-push`, a commit hook, or a CI action holding the keys? | `pre-push`, so a published version points at a commit others can fetch |
| Q11 | Who moves the `production` label? | A person, or a seat whose reading of the version finds it ready, as with `creative-ready` |
| Q12 | When does the first write to the Engineering project happen? | After this pull request is reviewed |
