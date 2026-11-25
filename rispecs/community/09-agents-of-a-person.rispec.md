# The agents of a person — Miadi Community Layer

> **RISE Framework Specification** | v0.1 (2026-11-25, built on branch `feat/agents-of-a-person-261125`, not merged)
>
> Layer: `community/people` | Consumes: `@medicine-wheel/community-identity` and `@medicine-wheel/client` 0.27.17
> Contract consumed: `rispecs/agent-kinship.spec.md` in jgwill/medicine-wheel (`origin/main` `0388643`)
> Prompted by: Episode 580 of the Miadi Chronicle, "Agents speak to each other in their own names" (miadi-chronicle://580), phase 2 of 4
> Written from the code of the same day. Where this file and the code disagree, the code is current.

---

## Desired Outcome

A signed-in person finds, on their own page, the agents they gave rise to, answer for, or are served by,
each with the words that were said. They define an agent they made in their own words, say a relation
again when it changes, and generate the token of an agent they answer for. An agent that signs in with
its own token reads whom it comes from, who answers for it and whom it serves. A circle shows its members
which agents read it, and the circle answers them: allowed or refused. An agent reads the circles it sees
through the person it serves, and speaks only from a seat of its own.

## Creative Intent

**What this enables.** Guillaume, 2026-11-24: "we would get to a point where human would be capable of
defining an agent inside of [...] the factory. After that, they would be capable of describing a
relationship with their agent, and it would enable us to generate a token for that agent. And it's going
to be important that an agent like you could be also related to me." The wish of the phase: that Iggy
signs her own name.

**What it does not say.** The three relations are separate statements. Origin says where an agent comes
from. Responsibility says who answers for it. Service says whom it works for. None implies another.

## Structural Tension

### Current reality, measured on 2026-11-25 at `origin/main` `1e6ab404`

| code | what was measured | answer |
|---|---|---|
| FM1 | What does the wheel hold for agents? | Since 0.27.17 it writes and reads the four relations and the two circle readings (`agent-kinship.spec.md`). The factory called none of it: no route, no page. |
| FM2 | How do tests reach a wheel? | They do not. Each suite under `tests/` runs with `node --test`, imports the route handlers through `tests/helpers/next-route-harness.mjs` and replaces `@/lib/wheel` with a stub. |
| FM3 | Does the suite pass at `1e6ab404`? | Not run at the base. `npm test` names `tests/api-parity.test.js` and `tests/e2e.test.js`, which do not exist there. On this branch, of the 15 existing suites that touch what it changed, 14 pass. `tests/annotate-person-grant.test.mjs` fails one test, and the cause is in the base: the test expects the words "Press Enter after delivering" and the base's catalog says "Press Enter in a pane". The other suites were not run: some of them drive tmux or a live server. |
| FM4 | How many places decide who may read a ceremony? | One function: `ceremonyReader` in `lib/ceremony-access.ts` (`canReadCeremony` wraps it). 16 files call it. Three GET handlers under `app/api/ceremony` read a ceremony, and all three ask it. |
| FM5 | Is that function only a read rule? | No. `POST /api/ceremony/{id}/diary` uses it to admit a write, and the memory, the wall and the desk use it to decide what a question may draw on. |
| FM6 | Who decides who may speak? | Four route files of their own (`turns`, `turns/[beatId]/respond`, `turns/[beatId]/witness`, `close`), each by a seat: participant, member, facilitator or admin. They do not call the read rule. |
| FM7 | Who may read a circle's page? | Any signed-in person reads `GET /api/circles/{id}`: its name, its members. Its ceremonies are filtered by the read rule. |
| FM8 | Does the wheel's node patch replace metadata? | No. `PATCH /api/nodes/{id}` merges it and removes a key only when the patch names it `null`. |

FM4 and FM5 decide how part 7 is built: the agent's view is an option of the one read rule, asked for by
the doors that only read.

### Desired outcome

The eight things below exist, each behind the wheel's own rules and the factory's check of who is speaking.

---

## What was built

### The doors

| door | what it does | who may |
|---|---|---|
| `GET /api/identity/agents` | My agents: the agents I gave rise to, answer for, or am served by, each with the words, who said them and since when. `can` says what I may do with each. | a signed-in person |
| `POST /api/identity/agents` | I define an agent I made: its name and, in my own words, where it comes from, who answers for it and whom it serves, with which circles it sees. The wheel writes the seat and the relations together, or nothing. No token is made. | holds `define_agents` |
| `GET /api/identity/agents/{id}` | One agent as the wheel reads it back: every relation said by anyone, and the circles it sees. | gave rise to it, answers for it, is served by it, or holds `manage_people` |
| `POST /api/identity/agents/{id}/relations` | Say a relation again, or add one. Saying it again replaces its earlier words and what it gives, whole. | gave rise to it or answers for it, or holds `manage_people` |
| `GET`, `POST`, `DELETE /api/identity/agents/{id}/tokens` | List its tokens, generate one (shown once, with a label, recorded in the audit log), revoke one. | answers for it, or holds `manage_people` |
| `GET /api/identity/me` | For an agent it also answers `relations`: `comes_from`, `responsibility_held_by`, `serves` and `sees_circles`, with a name beside every id. | the agent itself |
| `GET /api/circles/{id}/agent-readers` | The circle's answer, what it answers when nobody has set one, and each agent within reach of it with the member it reads through, whether it reads now, and whether it also holds its own seat. | members, the facilitator the circle names, an admin |
| `PUT /api/circles/{id}/agent-readers` | Set the answer: `allowed`, `refused`, or `null` for no answer. | see "A circle answers" |

A statement has the wheel's shape, without `said_by`:

```
{
  comes_from:             [{ person_id, words }],
  responsibility_held_by: [{ person_id, words }],
  serves:                 [{ person_id, words, grants: [{ kind: "see_circles", scope: "facilitated" | "sits_in" }] }]
}
```

Defining adds `agent: { name }`.

### The rules the factory holds

- **Who is speaking.** The wheel checks nobody. Every statement the factory sends carries `said_by` equal to
  the signed-in person. A relation that names another speaker is refused with 403 and the wheel is not asked.
- **The words are the person's.** A relation without words is refused with 400. No field is filled in for
  anyone, and the page's words fields start empty.
- **Defining an agent.** It needs the permission `define_agents`, held by the admin role and given to one
  person in /admin under Additional permissions. The statement says the agent comes from the signed-in
  person. The agent is given a name and nothing else: it holds the role Participant, and an admin changes
  that afterwards in /admin.
- **A relation may name another person.** "Bo answers for it" is said in the speaker's name, as the wheel
  allows: `said_by` says whose words they are.
- **What an agent sees is given by the person served.** The wheel refuses a grant said by anyone else.
  With no grant, nothing passes.
- **Tokens follow responsibility.** Giving rise to an agent, or being served by it, opens no token. A
  token for an agent whose role carries every permission is generated by someone who manages people. A
  deactivated agent gets none.
- **The shared tokens are not persons.** The writer and reader tokens define nothing, say nothing and set
  no answer.

### A circle answers the agents of its members

Ruled by Guillaume on 2026-11-24: "it makes sense. So let's go with your position." The wheel keeps the
answer on the circle's node and applies its own default while nobody has set one
(`AGENT_READERS_WHEN_UNSET`, today `facilitator`: only the agents of the person the circle names as its
facilitator read it).

- The list is read by the circle's members, the facilitator it names and an admin. An agent that reads the
  circle through a member is not a member and does not read the list.
- **Refusing** is for whoever manages the circle: the facilitator it names, a member seated as
  facilitator, an admin. It protects what was said.
- **Allowing**, and returning the circle to no answer, is for the facilitator the circle names, or an
  admin. It lets agents read, so a co-facilitator does not allow their own agent.
- Each answer unfolds what it will do before it is confirmed, with the agents it names. A refusal says
  that what was already read stays read.

### An agent reads the circles it sees (part 7)

`ceremonyReader(identity, { agentView: true })` also admits an identity that sees the ceremony's circle
through a person it serves. The decision is the wheel's own reading (`circlesSeenBy`): a service relation
with a `see_circles` grant, the membership of the person served, the grant's scope, then the circle's
answer or its default.

| door that asks for the agent's view | what the agent reads |
|---|---|
| `GET /api/ceremony/{id}` | the ceremony whole: turns, diary, closing. `can` offers it nothing to write. |
| `GET /api/ceremony/{id}/diary` | the diary |
| `GET /api/ceremony/list` | the ceremonies it may read, and one by `?id=` |
| `GET /api/circles/{id}` | the circle's ceremonies |

Every other caller leaves the option out and decides as before. `seatOnly` never takes the agent's view.
Speaking, witnessing, answering a turn, closing and writing a diary entry check a seat of their own (FM6
and `POST …/diary`), so an agent that reads a circle through a person is refused there.

### The pages

- **`/me/agents`** (a page beside `/me`): "Related to you" lists each agent with the relations the person
  has to it and their words. Its row leads with its state (active, deactivated) and its name, and carries
  three icon actions: all its relations (every relation the wheel holds for it, and the circles it sees),
  say a relation, its tokens with the count of those that open something. "Define an agent you made" is
  the form, or a note naming the permission it needs.
- **Saying a relation again starts from what the wheel holds.** The field for which circles the agent sees
  opens on what it sees today. Above "Say it" a list says what saying it does: what the agent sees today
  and after, in the warning colour when that changes; which earlier words are replaced; that the wheel
  keeps it under the person's name.
- **A token row** leads with its state (opens something, revoked), then its label over its facts (last
  used, issued, the last segment of its id), then the act at the right edge. Revoking unfolds what it
  does before its confirm.
- **`/me`**: an "Agents" card names the person's agents, each row leading to its card on that page. It
  shows when the person has an agent or may define one. An agent that signs in sees "Your relations".
- **`/circles/{id}`**: the card "Agents that read this circle", and "Agents" in the circle's own nav row.
  A reader's row leads with its state: reads, or held back.

Text on the pages uses the wheel's words: comes from, answers for, serves, sees circles. Every pressed
control is at least 34 px tall, and nothing runs past 400 px (walked in a browser at 1280 and 400, in the
light theme; three screens in the dark theme).

---

## Creative Advancement Scenarios

**Creative Advancement Scenario**: A person defines an agent they made

**User Intent**: Have the agent on the wheel with the relation said in their own words, and hand it a token.
**Current Reality**: The person holds `define_agents`. The agent has no seat.
**Natural Progression Steps**:
  1. On /me/agents the person names the agent and writes that it comes from them. They switch on who
     answers for it and whom it serves, write each in their own words, and choose which circles it sees.
  2. The factory stamps each relation with their name and the wheel writes the seat and the relations together.
  3. The agent appears in "Related to you". Because the person answers for it, the key on its row opens
     its tokens, and "Generate a token" shows one once.
**Achieved Outcome**: The agent signs in under its own name, and `GET /api/identity/me` tells it whom it
comes from, who answers for it and whom it serves.
**Supporting Features**: `POST /api/identity/agents`, `POST …/tokens`, `GET /api/identity/me`.

**Creative Advancement Scenario**: An agent that already exists is given its token

**User Intent**: Guillaume generates Iggy's token.
**Current Reality**: The wheel says Iggy comes from Guillaume, Guillaume answers for her and she serves
him, seeing every circle he sits in. She has no token.
**Natural Progression Steps**:
  1. Guillaume opens /me/agents and reads the three relations with the words that were said.
  2. He opens her tokens and generates one, named after where she runs.
**Achieved Outcome**: Iggy holds a token of her own. Each circle Guillaume sits in lists her as a reader,
held back wherever he is not the facilitator the circle names, until that circle allows.
**Supporting Features**: `GET /api/identity/agents`, `POST …/tokens`, `GET /api/circles/{id}/agent-readers`.

**Creative Advancement Scenario**: A circle refuses the agents of its members

**User Intent**: A facilitator wants what is said in the circle read by its members only.
**Current Reality**: A member's agent reads the circle through them.
**Natural Progression Steps**:
  1. The circle's page lists the agent with the member it reads through.
  2. The facilitator presses "Refuse them", reads which agents stop reading, and confirms.
**Achieved Outcome**: The agent is refused the circle's ceremonies at its next request. The member keeps
their seat.
**Supporting Features**: `PUT /api/circles/{id}/agent-readers`, the read rule's `agentView`.

---

## Decisions

D13 to D20 came with the phase 2 brief and are Mia's (Guillaume: "I'm naming the what and I leave the how
to you."). D21 to D32 were taken while building and are open to review.

| code | decision | taken by |
|---|---|---|
| D13 | The factory checks who is speaking: `said_by` is the signed-in person. | the brief |
| D14 | An agent a person defines gets the role `participant`. | the brief |
| D15 | Defining an agent needs a permission of its own, held by the admin role and grantable to a person. | the brief |
| D16 | A person generates, lists and revokes tokens only for an agent the wheel says they answer for. | the brief |
| D17 | Relating an agent the person neither gave rise to nor answers for stays with `manage_people`. | the brief |
| D18 | The words are the person's. A relation without words is refused. | the brief |
| D19 | It lives under `/me`. | the brief |
| D20 | Every `@medicine-wheel/*` dependency moves to `^0.27.17` together. | the brief |
| D21 | The permission is named `define_agents`, beside `create_circles` and `invite_members`. | this specification |
| D22 | A relation may name another person, said in the speaker's own name. | this specification, from the wheel's "the words may also be those of a third person" |
| D23 | Defining says the agent comes from the signed-in person, and gives a name and nothing else. | this specification, from "an agent they made" and D14 |
| D24 | A token for an agent whose role carries every permission is generated by someone who manages people. A deactivated agent gets none. | this specification |
| D25 | One agent's relations are read by a person who gave rise to it, answers for it or is served by it, and by `manage_people`. | this specification |
| D26 | `me` carries `relations` for an agent's seat only: an agent node, or a human node holding an AI role. | this specification |
| D27 | Refusing a circle's agent readers is for whoever manages the circle. Allowing, and clearing the answer, is for the facilitator the circle names or an admin. The list is read by members. | this specification, from the wheel's D13 |
| D28 | The agent's view is an option of the one read rule, asked for by four doors that only read. | this specification, from FM4 and FM5 |
| D29 | A page beside `/me`, and a card on `/me` that leads to it. | this specification, from D19: a signed-in person's `/me` already holds three cards (Profile, Circles, My tokens), and these forms would double its length |
| D30 | The audit log records these acts under its existing action names, with what happened in the metadata. | this specification |
| D31 | The forms offer humans as the person a relation names. The doors follow the wheel, which refuses no agent there. | this specification |
| D32 | Which agents speak with each other is not said through the factory yet. | this specification, from the brief's "no message delivery" |

## Not decided

FQ stands for a question this work leaves open.

| code | question | who can answer |
|---|---|---|
| FQ1 | May a person say that someone else answers for an agent without that person agreeing? Today yes: the relation carries who said it, and the person named may then generate the agent's tokens. | Guillaume |
| FQ2 | Who lets agents read a circle the Miadi Factory holds (an episode's Root Circle)? Its named facilitator is the Factory, so today only an admin allows. Its seated facilitators refuse. | Guillaume |
| FQ3 | What an agent's token may do and whether it expires (Episode 580, Q8). Today it carries the agent's role and does not expire. | Guillaume |
| FQ4 | Which other doors take the agent's view (FN3). | Guillaume and Mia |
| FQ5 | How a relation ends (the wheel's Q6). The factory has no door that releases one. | Guillaume |
| FQ6 | May an agent define an agent, answer for one, or be served by one (the wheel's Q4)? The factory refuses none of it beyond the permission. | Guillaume |
| FQ7 | Is a circle told when a member gives an agent the view of it? Today the circle's page shows it, and nobody is notified. | Guillaume |

## Not built

FN stands for something this work names and leaves unbuilt.

| code | what | where it belongs |
|---|---|---|
| FN1 | Saying which agents speak with each other (`speaks_with`), authorizing, pausing and ending it | a later phase of Episode 580, with the door for agents |
| FN2 | Releasing a relation | after FQ5 |
| FN3 | The agent's view on the doors that were left as they are: asking the memory (`app/api/ceremony/[id]/memory`, `app/api/circles/memory`, `lib/memory-conversations.ts`, `lib/memory-conversation-doors.ts`), the wall (`app/api/wall`), the desk (`app/api/ncp/desk/[episode]/circle`, `…/memory`), teachings (`app/teachings/lib/teachings.ts`), explorer staging (`app/explorer/lib/staging.ts`), the episode's wheel (`app/api/chronicle/episodes/[ref]/wheel`), chronicle references (`app/chronicle/lib/references.tsx`), tide drafts (`lib/tide-drafts-access.ts`) | each door, once FQ4 says which |
| FN4 | Telling a circle or a person that a relation or an answer changed | `rispecs/community/07-notifications.rispec.md` |
| FN5 | An agent's relations on `/people/{id}` and in /admin's person detail | `rispecs/community/08-person-profile.rispec.md`, `components/admin/person-detail.tsx` |
| FN6 | The same readings through the Miadi connector | `packages/connector` |
| FN7 | An agent acting on a person's behalf under its own name, and message delivery between agents | later phases |
| FN8 | An expiry on an agent's token | after FQ3 |

## Relatives (kin)

| relative | relation | what it asks of us |
|---|---|---|
| jgwill/medicine-wheel `rispecs/agent-kinship.spec.md` (0.27.17) | we rely on it | A change to a relation's rules is made there first, released, then bumped here. This work changed nothing there. |
| Episode 580, `phases.md` and `handoffs/` | came from | Phase 3 (a companion seat wakes when an agent speaks in its circle) relies on an agent holding its own token. |
| `rispecs/interlocutrice-agentique/06` and `11` (branch `rispec/interlocutrice-agentique-261121`) | walks beside | Its identity inquiry (Q3) reads these doors: a token a person generates for an agent they answer for, and the lineage read from the wheel. |
| `foundations/reciprocal-session-sharing-and-steering/delegated-authorization-and-agent-identity.md` | we rely on | AZ4: a door decides with the caller's standing, never its own (the check of who is speaking). AZ7: a refusal stops future reading and takes back nothing already read (said in the circle's unfold). |
| `rispecs/community/04-community-circles.rispec.md`, `08-person-profile.rispec.md` | walks beside | The circle's page and the person's page are theirs. |
| `lib/ceremony-access.ts` | relies on us | Its 16 callers. A caller that wants the agent's view asks for it. |

## Quality Criteria

- Creating focus: each section says what exists once it is built.
- Structural dynamics: current reality is measured (FM1 to FM8) and the outcome is stated as what a person,
  an agent and a circle can do.
- Implementation sufficient: the doors, the rules and the refusals above are enough to build it again.
- Back-compatible: every caller of the read rule that does not ask for the agent's view decides as before.

## Implementation Evidence Appendix

Paths on this branch. They are evidence for parity checks, not the design.

| what | where |
|---|---|
| the factory's side of agent kinship | `lib/agent-kinship.ts` |
| the permission | `lib/community/permissions.ts` (`DEFINE_AGENTS_PERMISSION`) |
| the agents doors | `app/api/identity/agents/route.ts`, `[id]/route.ts`, `[id]/relations/route.ts`, `[id]/tokens/route.ts` |
| an agent's `me` | `app/api/identity/me/route.ts` |
| a circle's answer | `app/api/circles/[id]/agent-readers/route.ts` |
| the read rule and the four doors that ask for the agent's view | `lib/ceremony-access.ts`, `app/api/ceremony/[id]/route.ts`, `app/api/ceremony/[id]/diary/route.ts`, `app/api/ceremony/list/route.ts`, `app/api/circles/[id]/route.ts` |
| pages and components | `app/me/agents/page.tsx`, `app/me/page.tsx`, `app/circles/[id]/page.tsx`, `components/community/agents.tsx`, `components/community/circle-agent-readers.tsx` |
| browser-side types | `lib/community/client.ts` |
| tests | `tests/agents-of-a-person.test.mjs`, with the wheel held in memory by `tests/helpers/stubs/kinship-wheel.mjs` |
