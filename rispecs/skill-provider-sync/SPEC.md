# Skill provider sync

How a skill kept in a repository and the same skill in the language-model-ops provider (LangFuse today) stay one skill. Proposed 2026-11-14 by Mia for the Miadi Factory, at Guillaume's request ("The specification is yours to write; I want to see it before anything is built"). Nothing here is built.

## Desired outcome

Every skill the factory serves from LangFuse has one home in a repository, and the two hold the same files. Anyone reading the repository's `.miadi/capabilities.jsonl` sees which provider version serves each skill, and anyone reading the skill in LangFuse sees the repository and commit it came from. A difference between them is found the same day and resolved toward the repository, or brought to a person when both changed.

## Current reality

`01-current-reality.md`: skills are stated per repository in `.miadi/capabilities.jsonl`, and three skills live in LangFuse with no repository. Nothing joins the two.

## Structural tension

Guillaume, 2026-11-14: "A skill is a capability", stored in a repository where the factory, and anyone in the community, can see what is offered; "the skill where it lives in its repository, and the skill in LangFuse, have to stay the same skill." Today a skill lives in one place or the other, never both, so a skill can change in LangFuse and its repository never hears of it.

## 1. What makes them the same skill

- **The name.** The LangFuse skill's name is the `name` in the repository's `SKILL.md` frontmatter, and the capability row's `name`.
- **The home.** Each LangFuse version carries, in its commit message and as a tag, the capability address `miadi-capability:<owner>/<repo>/skill/<name>` and the commit it was read at: `from miadi-capability:jgwill/Miadi/skill/episode-video-describe @ <sha>`.
- **The files.** Same skill means the same set of paths with the same sha256 for each. LangFuse returns each file's `sha256Hash`, so the comparison needs no content download.
- **The row.** The capability row gains a `provider` field: `{"name": "langfuse", "domain": "ceremony", "skill": "<name>", "version": <n>, "label": "production", "files_sha256": "<one hash over the sorted path and hash pairs>"}`. The field belongs to the schema `medicine-wheel/repository-capabilities`, so it is an upstream change in `@medicine-wheel/developer-repository-mapping` (jgwill/medicine-wheel).

## 2. The repository is the home, the provider follows

- A change is made in the repository, reviewed and committed there. The provider receives it as a new version.
- An edit made in LangFuse's interface is not lost and not trusted silently: the sync turns it into a proposed change to the repository (a branch and a pull request), and the provider keeps serving its last production version until the change is merged.
- A skill that exists only in LangFuse is listed, never moved or deleted by the sync. Its home is chosen by a person, because choosing a repository is choosing who maintains it.

## 3. The states, and what each one does

| state | seen when | the sync does |
|---|---|---|
| in step | files hash the same, row and version name each other | nothing |
| repository ahead | the default branch's files differ from the production version | creates a new provider version from the commit, moves `production` to it after the check in section 5, writes the version into the row |
| provider ahead | a provider version newer than the row's, made outside the sync | opens a pull request in the repository with that version's files, and holds |
| both changed | the repository and the provider each changed since the last in-step | holds, and brings both diffs to the person who maintains the repository |
| provider only | a skill in LangFuse with no repository home | lists it with its versions, and asks for a home |
| repository only | a skill row the provider has never served | nothing, unless the row asks for a provider (a skill is served from LangFuse only by choice) |

A prompt that names a skill in its config (`episode-video-describe`) follows: when its skill moves to a new production version, the sync reports the prompt as behind, and a new prompt version names the new skill version (the rule of `rispecs/episode-video-consent-checks/05-export.md`).

## 4. Where it runs

- **The command.** `llmops skills status|push|pull` in `@miadi/llmops`, the package that already reads the provider's domains and saves the prompt that points to a skill. `status` reads a repository's `.miadi/capabilities.jsonl` at its default branch and the provider, and prints one line per skill with its state. `push` makes provider versions for "repository ahead". `pull` opens the pull request for "provider ahead". Each act is written to a ledger.
- **When.** Once a day in the factory's delivery sweep (`scripts/ops/miadi-delivery.sh`, a new `skills` line), which already compares what is released with where it runs and lists what is held. And on demand, after a skill is committed.
- **Keys.** The provider's keys per domain, as `@miadi/llmops` reads them today. The pull request is opened under the factory's own GitHub identity (`miadifactory`), so the repository's history says who proposed it.
- **Other people's repositories.** The factory reads anyone's `.miadi/capabilities.jsonl`, as `miadi-repomap` does. It serves another person's skill from its own provider only when that person asks, and the row then names both: the owner's repository and the factory's provider version.

## 5. The check before `production` moves

A new provider version is labelled `production` only when: its files hash the same as the commit's; its `SKILL.md` frontmatter name equals the row's; the commit is on the default branch. Otherwise it stays at `latest` and the sync names what failed.

## 6. Hosts

An agent on a host gets a skill the way it does today, from its repository through the kit's plugins, or from the provider with `langfuse skills install` and its lock file. Both now hold the same files, so either is correct. Choosing one per kind of agent is outside this spec.

## 7. Who carries it

T8, software development: the command in `@miadi/llmops` and the sweep's `skills` line are shared code, built on a branch and a worktree. The `provider` field in the capability row is an upstream change in jgwill/medicine-wheel, carried by the `medicine-wheel-upstream-delivery` practice. The routing proposal of 2026-11-13 (`_staging_for_new_episodes/routing-a-decomposition-to-teams-261113/`) would ask Jev the same question, and this spec is a fair first case for it.

## Scenarios

### The first one: `episode-video-describe` gets its home

**Current reality:** versions 1 and 2 exist only in LangFuse. Its files exist in a scratchpad.
**Steps:** a person names the home (proposed: jgwill/Miadi `skills/episode-video-describe/`, beside `skills/miadi-factory-mail/` and the package `@miadi/llmops` that reads its prompt). The files of version 2 are committed there. The scan writes its row. `llmops skills status` reads "in step", and the row names provider version 2.
**Achieved:** the skill is visible in the repository's capabilities, and its LangFuse version names its commit.

### A change made in the repository

**Steps:** a rule is corrected in `SKILL.md` and committed to the default branch. The sweep sees "repository ahead", makes version 3, checks it, moves `production`, writes version 3 into the row, and reports the prompt as behind its skill.
**Achieved:** the provider serves the corrected rule the same day, and the prompt's next version names it.

### A change made in LangFuse's interface

**Steps:** someone edits the skill in LangFuse and publishes version 4. The sweep sees "provider ahead", opens a pull request with version 4's files, and keeps `production` on version 3.
**Achieved:** the edit reaches the repository as a proposal a person merges or declines. Nothing is lost and nothing changes silently.

## What this spec does not decide

The home of the three skills that live only in LangFuse, the label policy beyond `production`, and the choice of host install per kind of agent. The first is held for a person, by skill.
