# Context layer

## Terms used in this packet

The frameworks studied use the same words for different things (`lanes/L2-…` C1, `lanes/L1-…` R3).
This packet fixes one meaning for each.

| term | meaning here | closest source meaning |
|---|---|---|
| persona | who acts: identity, voice, character. Holds no capability and no duty by itself | persona-json identity, voice and personality slices; OpenPersona Soul; Letta `persona` block |
| persona type | the kind of actor that can hold a responsibility: a person, a lead seat, a research lane, a fresh reader, a companion | PROV `Person` and `SoftwareAgent`; the lane and fresh-reader practice of Episode 574's README |
| capability | one named thing an actor can be given to do, with a description of what it does and when to use it | Agent Skills skill; A2A `skills[]`; persona-json `capabilities` (which mixes permission flags in) |
| responsibility | a kind of work on one packet that someone answers for, with named outputs | CRediT role; RACI row; PROV role on an association |
| assignment | the record joining a persona, a responsibility and one packet, with the delegator when work is handed on | PROV qualified association and `actedOnBehalfOf` |
| permission | what an actor is allowed to reach while it holds an assignment | RBAC permission assigned to a role; object capability reference |
| mode | a situational override on a persona, not a second persona | persona-json `guidelines`; M365 `behavior_overrides` |
| steward | an actor who manages something on behalf of someone else, who keeps the decision | DAMA-DMBOK steward (secondary); OCAP "ownership is distinct from stewardship" |

"Role" is not used as a record name, because it carries four meanings across RBAC, PROV, CRediT and
role theory (`lanes/L2-…` §2).

## Fields, decomposed

| lane | field | file |
|---|---|---|
| L1 | agent and persona definition specifications | `lanes/L1-persona-specifications.md` |
| L2 | role theory, responsibility assignment, access control, provenance, data stewardship | `lanes/L2-roles-responsibility-stewardship.md` |
| L3 | evidence on personas and roles in language-model agents | `lanes/L3-multi-persona-llm-evidence.md` |
| L4 | revision of research methods by their users: living reviews, protocols, design rationale | `lanes/L4-method-revision-and-living-review.md` |
| L5 | the factory today: `data/*.json`, their readers, the copies of the method (local, no web) | `lanes/L5-local-factory-context.md` |
| L6 | what a discussion of a packet needs, and where intent sits at the start of research | `lanes/L6-discussion-and-intent.md` |

L1 to L4 and L6 are external; L5 is local. L6 was added after Guillaume's message about discussion
and intent, while L1 to L5 ran.

## Provenance and source quality

- Every lane opened its sources on 2026-11-22 and marked each `verified: true` only when it read
  the text or abstract that supports the claim. Abstract-only and partial reads are marked in the
  lane files. Unopened sources are `verified: false`.
- Lanes L1 to L5 and L6 ran on Claude Sonnet 5.5, briefed by a Claude Opus 5.5 lead seat in tmux
  `t6-quick-edit-skill-deep-research-foundations` (miadi-tmux://mia@gaia:t6-quick-edit-skill-deep-research-foundations).
- Wilson (2008) is cited from Guillaume's own study in `miadisabelle/Etuaptmumk-RSM`
  `sources/wilson-2008-research-is-ceremony/`, with page numbers, as the
  `ritual-design-indigenous-research-paradigms` field does.
- CARE and OCAP are reported as text. How they apply is for the people who hold them.

## Ledger conventions

`source-ledger.yaml` lists every source with the lane prefix in its id (`L2-S13` is lane L2's
source S13). `supports` names the lane finding it backs. The lane file holds the detail.

## Placement and distribution

- The packet lives in jgwill/Miadi `foundations/personas-capabilities-and-research-stewardship/`
  and ships in `@miadi/foundations` (`node packages/foundations/scripts/release.mjs`).
- Address: `miadi-foundation:personas-capabilities-and-research-stewardship`.
- Held by Episode 574 (miadi-chronicle://574) with the relation `draws-its-methodology-from`,
  through the foundation door, once released.
- Explored before it existed in the Chronicle staging folder
  `_staging_for_new_episodes/personas-capabilities-and-research-stewardship-261122/`.

## Related

- jgwill/miadi-orchestration-kit#167: where `deep-research-foundations` goes and its revision.
- jgwill/Miadi#679: deprecation of the old endpoints. Item 3 slates `app/api/session/start` and
  `lib/session-manager.ts`, two readers of `data/`.
- jgwill/Miadi#61 (knowledge graph from the three files), jgwill/Miadi#405 (Miette-echo persona
  architecture, packets never written).
- Packets: `external-research-contributor` (a seat named for its responsibility, not its provider),
  `delegation-and-adjustable-autonomy`, `ritual-design-indigenous-research-paradigms`,
  `multi-agent-systems-and-software-orchestration`.
