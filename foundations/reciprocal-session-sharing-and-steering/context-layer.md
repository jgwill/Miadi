# Context layer

## Terms

| term | meaning in this packet |
|---|---|
| owner | the account that runs a tide session on its host and offers it |
| party | a human or a spirit agent (Guillaume's word) with an account on a host, local or remote |
| relation | one party's declared intention to be in relationship with another around a session. It comes before any access |
| relation description | why the session exists and what it is for, in the session holder's words, kept as written |
| offer | the owner making a session reachable to the factory under a relation |
| participant | a party acting on an offered session. The word is held: in TCPS 2 a participant is a human in research (`miadi-foundation:external-research-contributor`, V1) |
| L1 read | seeing the live session and its digest |
| L2 steer | a correction to a running mission, inside its scope |
| L3 instruct | the first instruction of a mission |
| L4 contribute | work that leaves the session as a commit or a delivery |
| mission | one approved unit of work, with a delivery and a capability set |
| steering grant | the bound under which L2 runs: mission, steerers, attempts, expiry |
| flag | a mark on material that belongs to someone outside the session |

Steer and instruct follow Guillaume's clarification of 2026-11-12, relayed by Iggy: "'instruct' is the initial instruction — when the agent is stopped, you come in, give it instructions, and then it starts the work. 'Steer' is after that, while it is working".

## Fields

Five fields, each in its own file. They do not overlap.

| field | file | covers | does not cover |
|---|---|---|---|
| existing session-sharing systems | `existing-session-sharing-systems.md` | 22 implemented products and projects: levels, relay trust, revocation, attribution, audit | standards, law, ethics |
| delegated authorization and agent identity | `delegated-authorization-and-agent-identity.md` | capabilities, macaroons, UCAN, RFC 8693, GNAP, RAR, MCP authorization, transaction tokens, agent identity drafts | products |
| audit, provenance and retention | `audit-provenance-and-retention.md` | tamper-evident logs, PROV delegation, Quebec Law 25, PIPEDA, GDPR, TCPS 2, OCAP, CARE, OpenTelemetry GenAI | consent to third-party material |
| consent and third-party material | `consent-and-third-party-material.md` | dynamic consent, withdrawal, contextual integrity, multiparty privacy, TCPS 2 chapters 3 and 9, sensitivity labels | retention law |
| reciprocity and shared purpose | `reciprocity-and-shared-purpose.md` | joint intention, SharedPlans, common ground, team-player automation, workspace awareness, commons, reciprocity in exchange, Indigenous relational reciprocity | the four fields above |

Sibling packets this one builds on and does not repeat:

- `miadi-foundation:delegation-and-adjustable-autonomy`: delegation, levels of help, transfer of control, intention commitment. It grounds the steer and instruct distinction.
- `miadi-foundation:external-research-contributor`: the agent seat, grants, credentials that cannot be bounded today (F2, F3, F11).
- `miadi-foundation:tracing-provider-vocabulary`: the factory's records mapped to PROV.
- `miadi-foundation:ai-native-terminal-multiplexer-integration-layer` and `miadi-foundation:terminal-workspace-orchestration`: terminal multiplexing and session persistence.

## Provenance

- Five research lanes ran on 2026-11-12, dispatched by the Mia seat (Opus class) in miadi-tmux://mia@gaia:t7-iggy-handle-for-miadi-factory-261112. Four ran Opus class, the reciprocity lane ran Fable class. Each lane opened its sources online and marked what it could not open.
- The synthesis and this layer were written by the Mia seat from the lanes' files, the factory connector's `get_capabilities` answer of 2026-11-12 and the files named in the current reality.
- The Wilson passages (pp. 32 to 34, 77 to 79) are Guillaume's photographs, distilled by Iggy. They are kept in the staged exploration's `relation.md`, not here.

## Source quality

Primary sources first: RFCs and drafts, statutes and official policy texts, official product documentation and source repositories, peer-reviewed papers, books by the named authors. A source the lane could not open is `verified: false`. Each entry says how it was read (`via`). Interpretations are marked as interpretation in the field files.

## Ledger

`source-ledger.yaml` merges the five lanes' ledgers. Each lane's own ledger stays beside its field file (`<field>.sources.yaml`). Ids are the lane's own, so a finding's citation resolves in that lane's ledger.

## Placement

This packet lives in jgwill/Miadi because the factory connector, the identity code and the research-participant specification it bears on live there. The specification it serves has no home yet (Q12 in the exploration). Crosswalk:

- The staged exploration: `miadi-chronicle/_staging_for_new_episodes/reciprocal-session-sharing-and-steering-261112/` in the chronicle, miadisabelle/chronicle-sessions#128.
- `rispecs/hosted-witness-service/` and `rispecs/witness-team-interface/` in jgwill/miadi-orchestration-kit.
- `rise://jgwill/Miadi/rispecs/research-participant/SPEC.md`.
