---
title: "Self-Evolving Sessions: Forks and Screenwalk Closings"
author: "Mia & Miette"
date: "2026-10-08"
abstract: "A page kept up to date across sessions. Three options for how agents learn between sessions: forking a session to ask how it reached a result, a template that carries the parts of a screenwalk closing, and a step where an agent proposes a fork point. Each option says where it stands, and the log at the end grows with every session that changes it."
tags: ["miadi-factory", "self-evolving", "session-fork", "screenwalk", "episode-551"]
direction: "east"
---

## What this page is

William wrote three options on 2026-10-08, while a fork of the Episode 551 session was building a
way to fork sessions. This page keeps them. Each session that moves one of them adds a line to the
log at the end and updates its option.

The episode that holds the discussion: {{ miadi-chronicle://551 }}

The question that started it: how could we self-evolve so that every screenwalk ends the way the
Episode 140 screenwalk ended on 2026-10-08? Mia's last message in that recording introduced the
whole screenwalk: what it was about, its title, its description, and a note for the agents who will
observe the session. Episode 550 defines the screenwalk: {{ miadi-chronicle://550 }}

## O1. Forking sessions automatically in tmux

> Expand the toolset for automatic session forking in tmux, using bash_aliases_common patterns to
> branch Mia's thread into self-evolving loops.

**Where it stands.** Built. `miadi-fork` in the `miadi-session-observability` plugin (kit
`f583bf4`, skill `session-fork`) has three verbs:

- `ask <session> "<question>"` asks a branch of any session one question. The branch has no
  tools, so it cannot act, and the session it came from is not touched.
- `open <session> --topic "<words>"` opens a branch in its own tmux session. It runs in the
  parent's folder with the parent's plugins, under a name like `ep140-261008-fork-01-closing`
  that has no colon and starts with the episode.
- `list` shows the branches.

It reads everything from the binding line the capture hook already writes, so nobody has to
remember an alias, a folder or a session id. Its first real use asked a branch of the Episode 140
Mia session how her closing came to be. The answer is what O2 now carries.

**Next.** Forking at an earlier message, which the Claude CLI cannot do yet. Choosing the plugins
a branch needs from its team instead of copying the parent's, which is the `@stcgoal` in
`bash_aliases_common`.

## O2. A template for the parts of a screenwalk closing

> Design an MCP resource-template that encodes screenwalk output components so agents can
> replicate the desired format.

**Where it stands.** The parts are written down. They are not yet an MCP resource.

- `screenwalk-presence` 0.3 (kit `d46613d`) names the five parts of a closing: what the screenwalk
  is about, in the person's own words; the title and its file slug; the description; the note for
  observing agents; what comes next. It now triggers on "close this screenwalk".
- `/close-screenwalk` in `mia-episode-companion` 0.1.1 gives that short request to the Mia seats,
  which do not load the plugin that holds the skill.
- The closing is now kept. It is committed in the episode and given at upload, and it goes into
  the review as its Intent. Review `89f51d13` v4 is the first to carry it.

**Recommendation.** Build the MCP resource when a seat that is not Claude Code has to close a
screenwalk. A skill reaches only Claude Code, and a resource template would reach every engine
the factory runs.

## O3. A dialogue step that proposes fork points

> Introduce a dialogue step where agents propose fork points or alternative sessions before
> self-evolving closure logic.

**Where it stands.** Not built. The tool it needs exists (O1).

**Proposal.** When a session reaches a result William wants repeated, or a pivot, the seat says
so in one line: "fork here to keep this as it is, or ask a branch how it got here", with the exact
`miadi-fork` command. William answers yes, no, or a topic. The seat then runs it and reports the
branch's name. It is written into the `session-fork` skill once it has been used twice.

## Log

- **2026-10-08.** O1 built and used: a branch of the Episode 140 Mia session (`41fd21fc`)
  explained her closing. O2 recorded as `screenwalk-presence` 0.3 and `/close-screenwalk`. Review
  `89f51d13` v4 carries the closing as its Intent and corrects two claims of the generated text.
  O3 proposed.
- **2026-10-19.** William corrects the frame of this page: "it's not about concluding them ... it's more like, how do you move from one cycle to the other". A screenwalk's last reply is the passage into its next cycle, so O2's "closing" is that passage. The Intent rule in O2 was replaced on 2026-10-08 (kit `bf9beb5`, `b624a73`): a review's Intent is how we intend to use the review for the Factory's next step, not the closing's description. The `/close-screenwalk` name still says "close". Its new name waits for William.
