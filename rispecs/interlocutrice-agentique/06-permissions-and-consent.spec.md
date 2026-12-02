# 06 — Permissions and consent

> What she may do under delegation, what always returns to a person, how consent is held one element at a time, what holds between two agents, and which doors hold any of it today.

## 1. Whose identity she acts under, and whose calls she trusts

**Her own.** She acts under a credential of her own, so every act of hers can be told apart from a person's and from the Miadi Factory's. She never uses a person's sign-in or token. Which credential is the open identity inquiry (Q3, `11` § 3). With an account of her own, it is her own token, with a permission, role and responsibility granted to her. Added by a person, it is a token that person generates for her inside their account, so her acts carry their lineage back to them. Its reach and its expiry are open in both (Episode 580's Q8 asks it for Iggy's). On 2026-11-21 a writer token with no person acts as the Miadi Factory (`node:agent:1793203576790:qed8et`). Until she has a credential of her own her acts would be recorded as the factory's, so she is not built before Q3.

**The relations she acts in.** What she may do for a person, and what she may exchange with another agent, is held in relations the Medicine Wheel records (`11` § 2). On 2026-11-24 it records none of them (`11` § 4). Her delegations are read from them once they exist. Until then each act names its relation `unrecorded`, and she keeps no record of her own in their place.

**Her callers'.** `by` is the identity of the sign-in or token a call presents, read by her door, never the name a call gives itself (`04` § 1.1). A delegation of kind `asked_now` holds only for what that identity may ask. An agent is told apart from its person only when it presents a credential of its own (Q12, V3). Through the connector today a call is known by person and client only, and no field says an agent acted for a person (`11` § 5). Eleven screenwalk registrations of 2026-11-23 and 2026-11-24, made under Guillaume's sign-in, stand under his name alone (`01` R8).

## 2. What she does under delegation

**The work's community.** The people seated in the talking circles of the episode the work belongs to, and the factory's own addresses. Anyone else is outside it, and so is any public page. This follows the rule set with Jerry: "A talking circle is inside the community."

| Operation | She may run it alone when | Permission or grant |
|---|---|---|
| `follow_thread` | the session is a seat working for the person served, or the session's owner has a consent record at L1 for her (for example a handle the owner opened) | the owner's consent record |
| `request_summary` | the watch is `following`, within its level, from one of its two sources | the watch's consent level |
| `message_agent` | she has an active relation with the agent and its contract allows the message's kind (§ 7), and the session's owner gave the level the kind needs: L1 for an observation, a question or a proposal, L2 and a steering grant for a steer | the relation and its contract, on the wheel. For a steer, the connector's steering grant |
| `subscribe_completion`, `adjust_watch`, `list_watch`, `account_for` | the watch or the ledger is hers, and `pause`, `resume`, `level` and `release` come from the person served or their agent | none beyond her identity |
| `register_artefact` | the kind's registry gives her the steward's right | `screenwalk_steward` for screenwalks |
| `relate` | both ends are equally open, or the crossing check passed | the chronicle writer's right |
| `route_by_purpose` | the crossing check passed. A route that asks a receiver to act becomes the receiver's request, which waits for a person | the receiver's door |
| `prepare_decision` | always | none: preparing decides nothing |
| `ask_consent` | the concerned person is inside the work's community. A first mail to a person waits for the word of the person served, as the factory mail skill requires, and the ask records it | the address her identity gives her (Q4) |
| `report` | the party is inside the work's community. An issue comment goes only on an issue the person served named for the work, in a private repository. A public repository's issue is outside the community | the address her identity gives her (Q4), the channel's writer right |

## 3. What always returns to a person

She prepares each of these and holds it for the person whose word it is. No delegation, standing word or count of rulings moves them to her.

1. Signing anything, and writing in a person's name or voice.
2. Deciding: approving, approving with changes, rejecting, accepting a mission's completion, answering any ask, ruling on a message held for the person, ruling on something she originated.
3. Giving or recording a consent, or recording a testimony.
4. A name: a registration's names, an episode's, a package's, hers.
5. Removing or deleting anything.
6. Money.
7. Anything that reaches people outside the work's community: a publication, a mail to someone outside, a public issue. The rule set with Jerry says it: "when it is a draft, the agent can work alone; when something will be shown outside the community, he signs it."
8. Minting an episode, opening an issue or a pull request, merging, publishing, deploying, adding a public hostname.
9. Giving an agent new work (L3 instruct). It is a request a person approves.
10. Ending another agent's session. A live session is held by its owner.
11. Marking an item checked by a person (the registry's `verification`).
12. Consenting to a relation between her and another agent. She proposes it and agrees its contract with the other agent. The person who answers for her consents. Added on 2026-11-24 from Episode 580's drawing, where a relation is active only with that consent. Whether the consent is given once or for each relation is Episode 580's Q5.

Items 1 to 11 are of 2026-11-21. Items 2, 4, 5, 6 and 7 are the questions Miette's teaching keeps with a person for the factory's mail presence. The others come from the factory's doors and rules named in `01-reverse-engineer.md`.

## 4. Consent one element at a time: the crossing rule

**Spaces.** A person's session. A person's mailbox. Her home (her watches and summaries). The private part of an episode (`captures/`, `ceremonies/`, which visitors do not read). An episode's room and its `scratch/` (visitors read them). A talking circle. The connector's ledger (every reader with the read tier reads it). A mail to another person. A public page.

**The rule.** An element crosses from one space to another only when a consent record (`05` § 3) names that element, the person concerned, the purpose and the destination. Consent is needed whenever the destination is read by someone the concerned person has not already allowed to read that element.

**What the connector holds of this rule: nothing.** Read in the connector map (jgwill/Miadi#1091):

- A record's `consent_boundary` "is stored and enforced nowhere" (F3). She may write the boundary on a record. No door reads it back, so it protects nothing by itself.
- A record that cites an episode "is visible to every reader with the read tier through the ledger tools, whatever the episode's own audience" (F12). So appending an observation about an episode is a crossing into a space wider than the episode, and the crossing check runs before it. This is where Episode 580's Q7, on episode audiences, bears on her: an audience governs an episode's files and not the ledger's records about it.
- `request_participant_consent` is the one built consent door, and it covers a person on the record in a video. For every other element the consent record has no home (Q11).

So the crossing rule is held by her own check and by no door. Where she relies on consent, that is its state on 2026-11-24.

**The steps.**
1. Before `route_by_purpose`, `relate`, `report` or `register_artefact` moves an element, she looks for its consent record.
2. When none exists, she holds the element and runs `ask_consent` for it alone.
3. The concerned person answers. The answer returns to her, and she offers it to the person who keeps consent for that space.
4. That keeper records it. Then the element crosses, and wherever it lands it cites the consent record.

**Levels of a session.** Read from `foundations/reciprocal-session-sharing-and-steering/consent-and-third-party-material.md`:

| Level | What she may do in the session |
|---|---|
| L1 read | read. Withheld material shows its kind, not its content |
| L2 steer | message the agent. A steer that would make it open withheld material waits for the owner |
| L3 instruct | a new mission. It takes withheld material only when the third party agreed to that purpose |
| L4 contribute | work built on withheld material leaves the session only after a release or a consent |

**Withdrawal.** She reads the consent record again before every read of a session and before every crossing, so a withdrawal takes effect at her next act: the watch moves to `held`, or the element stays where it is. A withdrawn consent stops further crossings of that element from that moment. What was read before cannot be unread. Her record says who read it and when.

**A mention is not a person on the record.** A person only named in a session, a video or a mail needs no consent ask. The connector's participant consent says it: "A person only mentioned, by name or as a kind of user, needs no question, so never ask because a name is spoken."

## 5. How her delegation grows

What she may decide alone grows the way the factory's mail presence's does (Miette's teaching), and as `rispecs/attention-and-rulings/` § 5 specifies: each answer to an ask she raised is kept as a ruling, and when the rulings on one kind of ask agree, the person may let her decide that kind alone. Such an act is recorded with `delegation.kind: "earned"` and the rule that allowed it. This needs that specification's ledger, which is not built, so on 2026-11-21 nothing of hers can be earned. The items of section 3 never become earned.

## 6. Which doors already hold the restraint

| Door | Holds it today | How |
|---|---|---|
| The registry's decide action | yes | refused unless it comes from the page under the person's own sign-in |
| The connector's requests (runs, work, completion, review operations) | yes | recorded `awaiting_approval`, decided by a person's click |
| The connector's steering | yes | within an approved run's grant |
| The connector's participant consent | yes | a link only the person in the video decides on |
| Mail from the factory | by rule only | the factory mail skill says a person's word comes before a first mail. `send_mail.py` does not check it |
| Beats and turns on the wheel | to confirm | not read in this session whether a writer token can write a beat in another's name |
| Her own host's pages | by design | they carry no decide or consent action (`04` § 1.2 D) |
| The registry's entry door, for who made an entry | no | it keeps the signed-in person or an agent the call names in its own words, never both (`01` R8) |
| The connector's records, for who acted | in part | every record names the signed-in person and the client. No field says an agent acted for a person (jgwill/Miadi#1091 F4) |
| The connector's `consent_boundary` | no | stored, enforced nowhere (F3) |
| A door for agents that checks a relation and its contract | not built | drawn in Episode 580, draft zero |

Where a door holds it, she relies on the door. Where only a rule holds it, she holds the act herself and raises an ask. Each such door is named in `STATUS.md` as work for the implementation.

## 7. Between two agents

What holds between her and another agent is recorded on the wheel, in the relation and its contract (`11` § 2). Three rules follow for her. They are read from Episode 580's drawing, which is draft zero.

1. **No relation, no message.** She writes to an agent only when their relation is active: proposed with a purpose, its contract agreed by both, consented to by the person who answers. Reading a session under its owner's consent needs no relation (`05` § 2.1).
2. **The contract says what goes to the person first.** Its `sent_to_person_first` is what "an agent may not act on from the other agent alone, for example a change to the work." A message of hers under it is held for the person. A message to her under it she puts to the person with her position, and she acts on the ruling, never on the message alone.
3. **Her own list still holds.** No contract can let another agent ask of her any act of § 3. A contract narrows what may pass. It never widens what she may do without a person.

Two of Episode 580's questions decide how heavy this is, and neither is settled here. Its Q5: whether the person's consent is given once for all their agents or for each relation. At her scale that is one consent, or one per agent she follows. Its Q6, what an agent may change without the person: § 3 is that list for her, kept per agent. The contract would keep one per relation. Whether one of them is enough is open.
