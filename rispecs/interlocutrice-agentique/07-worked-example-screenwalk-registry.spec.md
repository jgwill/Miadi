# 07 — Worked example: the screenwalk registry

> Her first case. The screenwalk registry is in production since 2026-11-21 (jgwill/Miadi#1072, Ref jgwill/Miadi#1016). She is the one who registers a screenwalk, holds its purposes apart, routes them, and keeps the human approval step in front of the person.

## Current reality, read on 2026-11-21

Episode 257 (miadi-chronicle://257) holds five registrations in `captures/screenwalk-<id>/registration.json`: `screenwalk-261120`, `screenwalk-2611200743-001`, `screenwalk-2611200835`, `screenwalk-2611201121`, `screenwalk-2611201332`. Each one:

- was registered by "Mia (Claude Code, seat t8-screenwalk-registration-2611200830)";
- is at revision 6, status `needs_review`, one round, no decision;
- has five purpose lists (`follow-ups`, `unfinished`, `circle-topics`, `review-references`, `edit-cuts`) and no route on any segment;
- has the Blue steps `safe_title` and `description` in progress and the four others not started.

So every one of them waits for a person's review, and none of their purposes has been sent anywhere yet. This is where she begins.

## What changed by 2026-11-23

- **The entry door** (jgwill/Miadi#1084, 2026-11-22): a whole registration is created as data in one call, amended part by part with a note, and entered through a page (`/screenwalks/new`).
- **Eighteen registrations** in Episode 257 on 2026-11-23. Twelve, made from 2026-11-20 to 2026-11-22, name their maker as the agent seat above. Six, made on 2026-11-23 through the entry door under Guillaume's sign-in, stand under his name (`11` § 4).
- **The flow standard**, stated in screenwalk `2611231602`: questioning, naming and registering are one flow that completes when the walk lands. A questioned walk arrives carrying factory starter prompts as its handoff, in `knowledge.prompts` (`11` § 5).

## The walk at landing, for a newly questioned screenwalk

Under the flow standard her part starts when the questioning ends, in the same flow. Read for `screenwalk-2611231602`, which carries four starter prompts.

| Step | Her operation | What happens | What stays with a person |
|---|---|---|---|
| L1 | `register_artefact` | At landing, one act through the entry door: the proposed safe title, title and description, the purpose lists and the four starter prompts, under her own credential, with the agent that questioned the walk kept as `said_by` when it is not her | The names |
| L2 | `prepare_decision` | The names wait on the registration's page. She raises no second ask | Approve, approve with changes or reject, on the page |
| L3 | `route_by_purpose` | Each starter prompt routed on its own: `delegated` (a work request awaiting approval) or `follow-up`. Four prompts, four routes, each recorded on the receiver's request | Approving each request. A prompt becomes a mission only then |
| L4 | `follow_thread` | On each session that takes an approved request | |
| L5 | `report` | One mail from her address: the registration, its page, the routes and what waits | Anything to send outside the community |

The walk of `screenwalk-2611200743-001` below stays the case for a registration that already exists.

## The walk, for `screenwalk-2611200743-001`

Its lists hold 9 follow-ups, 3 unfinished stretches, 3 talking-circle topics, 6 review references and 4 edit cuts.

| Step | Her operation | What happens | What stays with a person |
|---|---|---|---|
| 1 | `follow_thread` | Guillaume, through Iggy, asks her to follow the Blue work on this screenwalk. She opens a `seat` thread in her own index for Guillaume, `ST1`, concern "screenwalk-2611200743-001 reaches distributed media and factory follow-through", worked in the seat that carries the Blue work | Which seat works it |
| 2 | `register_artefact` | For a new upload, she registers it through the registry's door as steward, with a proposed safe title, title and description. For this one the registration exists: she reads it instead | The names |
| 3 | `prepare_decision` | The decision already has its door: round 1's names, waiting on the registration's page on `/screenwalks`. She raises no second ask. `decide_at` is that page, and the evidence the round carries goes on her watch and into her report | Approve, approve with changes, or reject, on the page. The door refuses the decision from any token |
| 4 | after a rejection | The person's note asks for something. A new round is proposed by the steward, with `basis` naming what the rejection asked. Round 1 stays | Deciding round 2 |
| 5 | `ask_consent` | Before a segment showing a person on the record (filmed, or their voice, words or screens) reaches a circle or a public page, she asks that person for that segment, through participant consent. A person only mentioned needs no question | The person's answer, and its record |
| 6 | `route_by_purpose` | Each list routed on its own purpose, with the registry's `route` action. A follow-up: `delegated` (a work request awaiting approval) or `follow-up`. A circle topic: `circle`, a handoff to the circle. A review reference: `review`. An edit cut: `work`, to the editor's timeline. An unfinished stretch: `follow-up`, as a research question. 25 segments, at least 25 routes | Approving each work request. Placing a cut. The circle's facilitator opening the topic |
| 7 | `route_by_purpose` to T4 | What cannot be followed up today becomes a goal, a new goal or a subgoal (Blue step 6), routed to the team that keeps goals | Choosing the goal |
| 8 | `subscribe_completion` | On the working seat's thread, so she hears when its mission is proposed complete | Accepting the completion |
| 9 | `report` | Blue step 4, "Reports to whoever we are accountable to": a mail from her address to Guillaume and Iggy, listing each route, each return point waiting and each consent asked | Anything to send outside the community |
| 10 | `account_for` | Asked "what did you do on this screenwalk", she answers from her act ledger | |

## The six Blue steps and her operations

| Blue step (`BLUE_STEPS`) | Her part |
|---|---|
| 1 Safe title | `register_artefact` proposes it, `prepare_decision` puts it in front of the person |
| 2 Description, built by questioning the video | the questioning is done by the seat that works the screenwalk. She registers the result as a proposal round |
| 3 Factory implementation sessions where the video names work | `route_by_purpose` with route `delegated`, then `follow_thread` on each session that takes the work |
| 4 Reports to whoever we are accountable to | `report` |
| 5 Research questions and follow-ups extracted | `route_by_purpose` from the `unfinished` and `follow-ups` lists |
| 6 What cannot be followed up today, routed into a goal | `route_by_purpose` to the team that keeps goals |

## Doors the walk needs that the registry does not have

On 2026-11-21 the registry's actions after creation were `decide`, `propose`, `revise`, `verify`, `transcript`, `purpose`, `purpose_segment` and `route`, and `stages` and `editing.cuts` were written only at creation. Since jgwill/Miadi#1084 the entry door's amend replaces whole parts after creation, `stages` and `editing` among them, by a steward, with a note. So moving a Blue step's state or adding an editor's cut is possible by replacing the part. An action that moves one step or adds one cut is still not built.

Two gaps remain, both changes in the registry first (an issue in jgwill/Miadi, then the action), before she relies on them:

- **A route for a starter prompt.** `route` takes a segment of a purpose list. Where a `knowledge.prompts` item was sent has no place on the registration (`11` § 5).
- **Both identities on one entry.** The door records either the signed-in person or the agent the call names, from the call's own words. It cannot keep the credential's identity and the agent's word together (`11` § 4).

## Purposes stay apart

A segment that is both a follow-up and an edit cut appears in two lists, with two ids, and is routed twice: once as work, once to the editor's timeline. Each route keeps its own `ref`, `by` and `at`. No route merges two purposes.

## The approval step stays in front of the person

The registry already holds the restraint: a decision on a registration's names is refused unless it comes from the page under the person's own sign-in. She relies on that door. She prepares the decision with its evidence, and names the page where it is taken. She never calls the decide action.

## Who does what on a screenwalk: an open question

The brief says she registers, holds the purposes apart and routes them. The kit's T6 criteria (branch feat/team-definitions-261120, not merged) say T6 carries "The Blue responsibility on each screenwalk, through the screenwalk registry: safe title, description built by questioning the video, purpose lists … and where each segment was routed", and that "It records where a purpose segment was sent; the team that receives it carries the work." Both are Guillaume's words, a day apart. This specification took the brief's reading on 2026-11-21 and recommended this split (Q9 in `SPEC.md`):

- **T6**, the receiving handle, questions the video, cuts its purpose lists and prepares the editing room, writing what it makes into the registration.
- **She** keeps the registration, its routes and its return points, follows T6's seat as a thread, and reports.

On 2026-11-23 two things sharpen the question without answering it. The flow standard asks the three acts to complete together at landing, so the split holds only if T6's handoff to her happens at landing, not in a catch-up. And a third carrier appeared: the person's own agent, which registered six questioned walks under the person's sign-in (`11` § 4, § 5).
