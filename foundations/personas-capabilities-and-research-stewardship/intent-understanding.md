# Intent understanding

## Why this packet exists now

On 2026-11-22 Guillaume asked for a foundations packet about revising `deep-research-foundations`
itself, researched in the factory and shipped, before the method is revised. His words are kept
whole in the exploration folder
`miadi-chronicle/_staging_for_new_episodes/personas-capabilities-and-research-stewardship-261122/.mia/`.
The part that sets the scope:

> we want multiple persona to actually cover the whole object that a deep research foundation is meant to cover in its contract basically

> So somehow we are doing two things. We're designing the foundation that we will use to do the refactoring of this new era of defining this whole core things that you're exploring for us in the factory, as well as how do we do deep research and how do we ensure that basically what gets generated is adequate.

> Expecting to be replaced is the names : AvaClaw, Kherix, MiaClaw for whatever "Stewardship Responsibilities" by Persona type and their capabilities and place in such process....

## Two designs, one packet

1. **The factory's persona layer.** `data/personas.json`, `capabilities.json` and `modes.json`
   (personas added 2025-06-26; last changed 2025-10-25 for personas and capabilities, 2026-02-12 for modes, per git) will be replaced this week. On 2026-11-21 Guillaume marked the admin page that
   edits them as deprecated and named OpenPersona and persona-json as sources to study, "pretty
   quick", not as the grounding.
2. **The research method.** `deep-research-foundations` names three bots as stewards, carries
   templates and paths from another person's project it was forked from, and exists in four
   copies. Its revision is jgwill/miadi-orchestration-kit#167.

Both turn on the same separation: who acts (a persona), what it is able to do (a capability), what
it answers for (a responsibility), and the record that joins them for one piece of work.

## Audiences

| audience | what this packet gives them |
|---|---|
| the seats revising the factory's persona layer this week | a model grounded in specifications, role frameworks and evidence, and the inventory of what reads `data/` today (`lanes/L5-local-factory-context.md`) |
| whoever revises `deep-research-foundations` (jgwill/miadi-orchestration-kit#167) | stewardship responsibilities by persona type, capability and phase; revision practice from evidence synthesis |
| Guillaume, writing the methodology of his MFA proposal | Episode 574 (miadi-chronicle://574), threads PT3 (methodology, "his information gathering") and PT2 (preliminary research): literature on how this research practice divides work and starts from intent |
| a person discussing any packet with an agent | what a packet must carry so the discussion has shared ground (`lanes/L6-discussion-and-intent.md`) |

## Current reality

- The skill's stewardship section names Kherix, MiaClaw and AvaClaw. Its `agent-templates.md`
  addresses another creator by name and audience, and `orchestration-patterns.md` points at that
  person's private notes folder.
- The skill's default placement names a Mighty Eagle registry and QMD indexing as defaults.
  Guillaume, 2026-11-22: distribution is through a package related to what it grounds, and QMD is
  an option.
- The factory's three data files mix identity, abilities and situational behaviour in one place
  (measured in `lanes/L5-local-factory-context.md`).

## Desired outcome

- A persona model in which a persona is identity and voice, a capability is a separate named unit,
  and a responsibility is recorded on an assignment for one piece of work.
- A method whose stewardship section states each responsibility by persona type, with the
  capabilities it needs and the phase where it acts, and which opens with the intent of the person
  asking.
- One canonical copy of the method with a change log, and packets that record which version of the
  method they followed.

## Decisions this packet supports

The decisions are listed with their evidence in `synthesis.md` (D1 to D8). They are proposals.
Guillaume, and the seats he names, decide them.
