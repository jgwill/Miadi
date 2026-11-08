# The stateloom stage in Miadi — kin

Who this plan is in relationship with, and what each relationship asks of it.

## Came from

**Guillaume, 2026-10-18**, asking that an agent control which diagram is showing — "it's his
job to actually show us the work" — prepare it to play back, and that a person mark any diagram
to give the agent its context; "it would be nice if we would be capable to reuse these design
components in other parts of the systems, like into jgwill/Miadi". The loom answered first
(jgwill/smcraft Spec 83); this folder is the Miadi half.

## We rely on

- **jgwill/smcraft** — the canvases, the stage, the marks format and its pure functions. What we
  need changed there, we change there first: an issue in jgwill/smcraft, a release, then the bump
  here. Never a copy of its components in this repository.
- **The chronicle vessel** — the diagram and its sidecar live in the episode folder
  (`<episode>/diagrams/`). Where the file lives is the relationship (jgwill/Miadi#593).
- **`miadi-package-truth`** — how a registry dependency enters this workspace.

## Walks beside

- **`@miadi/annotate-core` / `annotate-ui`** — marks on an agent's reply. A diagram mark uses the
  same words (`comment`, `looks_good`, `delete`, and `question` for an agent's), so a review of a
  drawing reads like a review of a reply.
- **The Mia episode companion** (jgwill/miadi-orchestration-kit `claude/mia-episode-companion`) —
  its wake now says what is on William's canvas and which marks wait; a mark made in Miadi joins
  that wake with nothing added.
- **The miadi-stateloom kit plugin** — `/stage-present`, `/stage-listen` for the seat.

## Relies on us

- Episode readers, who will see the drawing and its marks where they read the episode.
- The seat working in an episode, which reads what a person marked here exactly as on the loom.

## Decided

- **Guillaume, 2026-10-19** — the room draws the board, with the stage and the conversation with
  Mia on it: "it integrates Stateloom with the Miadi production factory … we are going to be able
  to have a discussion with the actual agent when we are actually using the episode companion."
  The board takes the Chronicle's palette.
