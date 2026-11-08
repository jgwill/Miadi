# Handoff: what to review in draft pull request jgwill/Miadi#980

Written 2026-11-08 by the seat that prepared the draft. Request: jgwill/Miadi#985.

## The ask

A video explainer that a person watches before reviewing jgwill/Miadi#980. It should say what changes, why, what was checked and what the person is being asked to decide. The audience is the person who owns the factory and is reading this for the first time since asking for it.

## Seat

| | |
|---|---|
| host | `hu`, account `jgi` |
| multiplexer | tmux, default socket |
| address | `miadi-tmux://jgi@hu:t8-llmops-prompt-and-skills-management-2611080839` |
| pane | `%6`, window 0. A pane id changes when tmux restarts |
| worktree | `/src/Miadi-llmops-skills-2611082`, branch `feature/llmops-skill-management` |
| Claude Code session | `6577cb65-2f3b-43ff-8bb9-a4b6cc412398`, resumed from `/src/Miadi-46` |

To hand a follow-up to this seat, run `/etc/claude-code/skills/dispatch-discipline/pane-write-guard.sh <tmux-target>` on `hu` and branch on its exit code. Write only on `0`. If it says a person is composing, leave the message on jgwill/Miadi#985 instead.

## How this work came about

1. The question was what can be traced of the agents themselves. A trace of a mission held what seats wrote about their work, and the record of the run stayed on the host.
2. The Langfuse AI Gateway looked like the answer. Set up and tried, it turned out to be a relay that holds an API key. It records calls made through it. It suits the factory's own server calls. It does not suit Claude Code seats followed through Remote Control. First call: `miadi-tracing:eng/trace/ff1ca46e396d287554cb47d714d80291`.
3. In the same project, the Skills beta appeared. That opened a new exploration: `skill-management-in-llmops-261108` (miadisabelle/chronicle-sessions#115).

## Aspects

- **A skill as an instrument.** `@miadi/llmops` holds prompts as versioned instruments and had no notion of a skill. 228 `SKILL.md` files were counted on one host, 25 with a version line. 37 sit outside any plugin.
- **The address.** `miadi-skill:<domain>/<name>[@<version>]` is its own scheme, so the provider of skill management can differ from the provider of tracing.
- **A skill and a capability.** The registry already counts `skill` as a capability kind (`packages/relational-git-repository-mapper/src/capabilities.ts`). `miadi-capability:<owner>/<repo>/skill/<name>` names the files in a repository. `miadi-skill:` names a published version.
- **The first skill.** `skills/miadi-llmops/SKILL.md` teaches the package and says how it is revised, and which changes go to a talking circle first.
- **Git and the provider in step.** Git is where a skill is written. One sync command publishes what changed and brings a provider edit back, and it stops and reports when both sides changed.
- **Where a repository keeps this.** The merge waits on one decision: the name of the home for factory records inside a repository.
- **Which skills.** Not all 37 would be managed. They could be classified by system, project, workflow and domain, in a talking circle.

## Results

What exists on the branch:

- `@miadi/llmops` 0.4.0 and `@miadi/episodic-memory-schema` 0.18.0 parse the address and read a `skills:` holding. Tests: 36 and 196 pass.
- The first skill exists, and its frontmatter parses.
- A review by a subagent found 8 defects, corrected in commit `9307f12b`.

What is only specified, and does not exist yet:

- Publishing a skill, the sync command, and running it from any repository (jgwill/Miadi#979).
- An episode's door and room showing a skill. Today only a manifest can record one.
- Nothing has been written to Langfuse by this work except one test call to the gateway.

## What the reviewer is asked to decide

- **D5**, the home inside a repository, is required before merging. See `rispecs/llmops-skill-management/repository-home.spec.md`.
- **Q8**, which skills may go to Langfuse Cloud. 27 of the 37 name a person, a host or a local path.
- **Q12**, when the first write to the Engineering project happens.

## Intended Use & Continuation

**The Deep Diver path.** Ask the notebook what a person must understand to review jgwill/Miadi#980, and what it shows working against what it only states. Make a video overview focused on what changes, why, what was checked and the three decisions above. Make an infographic of the two addresses, `miadi-capability:` and `miadi-skill:`, and the sync cycle.

Sources for the notebook: this handoff, `rispecs/llmops-skill-management/SPEC.md`, `rispecs/llmops-skill-management/repository-home.spec.md`, `skills/miadi-llmops/SKILL.md`.

`/notebook-from-handoff` commits its media beside this file. Before merging, a person decides whether that media stays in this branch.

### Open inquiries for the community

- When an agent says it followed a skill, what would you want to be able to check?
- Who should be able to mark a skill's version as the one everyone uses: a person, a circle, an agent that has read it?
- What should never leave a community's own machines inside a published skill?
- When a skill revises itself from what agents learn, what should a person see before that version is used?
