# Research Participant

An assistant from outside Miadi takes part in Miadi's work under its own accountable seat. It orients in an inquiry, contributes as the conversation goes, delivers results the platform can verify, and leaves a next step another session can pick up. The seat is named for what it offers, and the provider behind it can change.

Tracking: jgwill/Miadi#976. Grounding: `miadi-foundation:external-research-contributor` (jgwill/Miadi#975).

## Desired Outcome

- A person connects an external research assistant to Miadi with a credential made for that connection, and the assistant works under the seat **Research Participant**, never under that person's name or reach.
- The assistant is shown only what its responsibility allows, and reads only the inquiries it was given.
- A later reader of any record can tell who acted, who answers for it, through which client, what the actor claimed to be, and what the platform actually observed.
- A delivery ends in a receipt a local agent can verify byte for byte.
- Replacing the provider changes one client profile and one credential. The seat, its responsibility and its history stay.

## Current Reality

An outside assistant reaches Miadi by signing in with a person's token and then works as that person, with that person's whole reach. A seat held by software exists as a concept and a token can be labelled and revoked, but a token cannot be bounded by client, audience or time. The connector offers the same tools to everyone. Its most consequential write opens an issue, commits and pushes at the lowest tier. `STATUS.md` holds the inventory.

## Structural Tension

Outside assistants can already reach Miadi, but only by wearing a person. The desired state is a participant with its own name, bounded reach and verifiable deliveries, whose identity outlasts any provider. Each phase below moves one part of current reality toward that state.

## Vocabulary

| term | meaning |
|---|---|
| Responsibility | What a kind of participant may do. Held as a **participation profile**: `external_research_contributor` |
| Seat | An agent-held person on the wheel, acting in its own name |
| Accountable person | The human who answers for a seat |
| Client profile | A versioned description of one client. The only place a provider is named |
| Grant | One credential for one connection and environment: seat, client profile, audience, expiry |
| Audience | The inquiries, episodes and reviews a grant may read |
| Contribution | One bounded piece of work with a durable id, crossing conversations and traces |

## What is offered

Orient, converse, investigate, contribute, deliver, continue. A client profile declares which of these a client can do. The definitions are in the packet's `synthesis.md`.

## Decisions

Decisions D1 to D7 are in the packet's `synthesis.md`, with the reasoning. In short: a dedicated seat comes first (D1). It acts in its own name (D2). It is named for the responsibility (D3). There is one seat per responsibility and one credential per connection (D4). It reuses `integration_ai` plus a profile (D5). The profile is a ceiling (D6). A named person answers for it (D7).

## How these files are used

| file | gives |
|---|---|
| `participant-seat.spec.md` | the seat, profiles, grants, identity routes, the `/me` and admin surfaces |
| `participation-surface.spec.md` | what the connector offers a seat, audience, the new tools, attribution |
| `contribution-delivery-and-trace.spec.md` | the contribution's life, staging, manifest, receipt, trace |
| `user-experience.md` | what it is like for a person working with the assistant, in plain words, and the work so far read as steps |
| `research-participant.kin.md` | who this is in relationship with, and who holds what |
| `STATUS.md` | the first-pass inventory and the code anchors |

## Creative Advancement Scenarios

**Creative Advancement Scenario**: Replacing the provider

**User Intent**: Guillaume connects a different research assistant and wants the work done so far to remain whole.
**Current Reality**: The seat holds an inquiry's observations and deliveries, made through the first client profile.
**Natural Progression Steps**:
  1. A new client profile describes the new client: its sign-in, its offerings, what the platform can observe of it.
  2. An admin issues a new grant to the same seat for that client profile, and the accountable person revokes the old one.
  3. The new assistant calls `get_participation_context` and rehydrates from platform state.
**Achieved Outcome**: The new assistant continues the same inquiry, and earlier records still name the client profile that made them.
**Supporting Features**: client profiles, grants, attribution on every record, resumption from platform state.

**Creative Advancement Scenario**: A first contribution

**User Intent**: In a conversation with an external assistant, the person wants what emerges to live inside the inquiry it belongs to.
**Current Reality**: One existing inquiry is in the grant's audience. The assistant has never been connected before.
**Natural Progression Steps**:
  1. `get_capabilities` shows who the seat is, its grant, its audience and the tools it holds.
  2. `get_participation_context` shows the inquiry, its open questions, its pending decisions and what was left out.
  3. `begin_contribution` registers the person's input as a reference, apart from the assistant's interpretation.
  4. A correction the person makes is saved with `append_observation`, with no report required.
  5. `deliver_contribution` stages the artifact privately and returns a receipt.
  6. `record_handoff` names the next step, recorded and not yet acknowledged.
**Achieved Outcome**: A later session resumes from the same place, and a local agent retrieves the artifact and verifies its hash.
**Supporting Features**: the participation surface, contribution records, private staging, receipts.

## Phases

| phase | creates | file |
|---|---|---|
| 1. The seat and its ceiling | profiles, grants, identity routes, `/me` and admin surfaces | `participant-seat.spec.md` |
| 2. Orientation and contribution | discovery by profile, audience, new tools, attribution | `participation-surface.spec.md` |
| 3. Delivery and receipts | staging, manifest, receipt, promotion by decision | `contribution-delivery-and-trace.spec.md` |
| 4. Trace | connector instrumentation, coverage labels | `contribution-delivery-and-trace.spec.md` |
| 5. First connection and acceptance | the live seat and client, by a person, and C1 to C10 | this file |

Discovery that follows reach for human connections too is a later step, once seats have proven the mechanism.

## Acceptance checks

| | check |
|---|---|
| C1 | Authorized context is useful, and restricted context stays hidden through search and direct invocation |
| C2 | Changing a role or actor in a payload cannot impersonate a person or raise reach |
| C3 | Original input and assistant interpretation are separately addressable |
| C4 | Every connector operation is instrumented, and external work carries an honest coverage label |
| C5 | A conversational observation saves with no report and no execution |
| C6 | A local agent retrieves and verifies a delivered artifact, and retrying finalization makes no duplicate |
| C7 | Private saving never publishes, commits, pushes or opens an issue |
| C8 | Revocation blocks later calls within the declared delay, and sensitive writes fail closed |
| C9 | A resumed session recovers corrections, pending handoffs and open questions from platform state |
| C10 | Request, approval, dispatch, execution and human acceptance stay distinct |

## Boundaries

These specifications authorize no live role change, token, publication or execution. Creating the live seat, naming its accountable person, issuing its credential, connecting the client, and merging and deploying are done by a person on the main system. The records here support a practice of accountability and do not establish one.
