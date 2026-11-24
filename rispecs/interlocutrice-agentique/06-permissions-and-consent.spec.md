# 06 — Permissions and consent

> What she may do under delegation, what always returns to a person, and how consent is held one element at a time.

## 1. Whose identity she acts under, and whose calls she trusts

**Her own.** She acts under a credential of her own, so every act of hers can be told apart from a person's and from the Miadi Factory's. She never uses a person's sign-in or token. Which credential is the open identity inquiry (Q3, `11` § 2): under model A, her own account, email and token in the factory, with a permission, role and responsibility the factory grants. Under model B, a token generated for her inside the account of the person who creates her, so her acts read as that person's agent's. On 2026-11-21 a writer token with no person acts as the Miadi Factory (`node:agent:1793203576790:qed8et`). Until she has a credential of her own, her acts would be recorded as the factory's, so she is not built before Q3.

**The relationship she acts in.** Under either model, what she may do for a person is held in the relationship between her and that person, one relationship per person served. The Medicine Wheel records that relationship, and on 2026-11-23 it cannot yet (`11` § 3). Her delegations are read from it once it exists. Until then each act names its relationship `unrecorded`, and she keeps no local record of the relationship in its place.

**Her callers'.** `by` is the identity of the sign-in or token a call presents, read by her door, never the name a call gives itself (`04` § 1.1). A delegation of kind `asked_now` holds only for what that identity may ask. An agent of a person is told apart from the person only with a credential of its own (Q12), under model A or model B. On 2026-11-23 six screenwalk registrations made under Guillaume's sign-in stand under his name alone, which is the case this rule exists for (`11` § 4).

## 2. What she does under delegation

**The work's community.** The people seated in the talking circles of the episode the work belongs to, and the factory's own addresses. Anyone else is outside it, and so is any public page. This follows the rule set with Jerry: "A talking circle is inside the community."

| Operation | She may run it alone when | Permission or grant |
|---|---|---|
| `follow_thread` | the session is a seat working for the person served, or the session's owner has a consent record at L1 for her (for example a handle the owner opened) | the owner's consent record |
| `request_summary` | the watch is `following`, within its level, from one of its two sources | the watch's consent level |
| `message_agent` | the session's owner gave a steering grant that covers it (L2) | the connector's steering grant |
| `subscribe_completion`, `adjust_watch`, `list_watch`, `account_for` | the watch or the ledger is hers, and `pause`, `resume`, `level` and `release` come from the person served or their agent | none beyond her identity |
| `register_artefact` | the kind's registry gives her the steward's right | `screenwalk_steward` for screenwalks |
| `relate` | both ends are equally open, or the crossing check passed | the chronicle writer's right |
| `route_by_purpose` | the crossing check passed. A route that asks a receiver to act becomes the receiver's request, which waits for a person | the receiver's door |
| `prepare_decision` | always | none: preparing decides nothing |
| `ask_consent` | the concerned person is inside the work's community. A first mail to a person waits for the word of the person served, as the factory mail skill requires, and the ask records it | her address (Q4) |
| `report` | the party is inside the work's community. An issue comment goes only on an issue the person served named for the work, in a private repository. A public repository's issue is outside the community | her address, the channel's writer right |

## 3. What always returns to a person

She prepares each of these and holds it for the person whose word it is. No delegation, standing word or count of rulings moves them to her.

1. Signing anything, and writing in a person's name or voice.
2. Deciding: approving, approving with changes, rejecting, accepting a mission's completion, answering any ask.
3. Giving or recording a consent, or recording a testimony.
4. A name: a registration's names, an episode's, a package's, hers.
5. Removing or deleting anything.
6. Money.
7. Anything that reaches people outside the work's community: a publication, a mail to someone outside, a public issue. The rule set with Jerry says it: "when it is a draft, the agent can work alone; when something will be shown outside the community, he signs it."
8. Minting an episode, opening an issue or a pull request, merging, publishing, deploying, adding a public hostname.
9. Giving an agent new work (L3 instruct). It is a request a person approves.
10. Ending another agent's session. A live session is held by its owner.
11. Marking an item checked by a person (the registry's `verification`).

Items 2, 4, 5, 6 and 7 are the questions Miette's teaching keeps with a person for the factory's mail presence. The others come from the factory's doors and rules named in `01-reverse-engineer.md`.

## 4. Consent one element at a time: the crossing rule

**Spaces.** A person's session. A person's mailbox. Her home (her watches and summaries). The private part of an episode (`captures/`, `ceremonies/`, which visitors do not read). An episode's room and its `scratch/` (visitors read them). A talking circle. A mail to another person. A public page.

**The rule.** An element crosses from one space to another only when a consent record (`05` § 3) names that element, the person concerned, the purpose and the destination. Consent is needed whenever the destination is read by someone the concerned person has not already allowed to read that element.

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

What she may decide alone grows the way the factory's mail presence's does (Miette's teaching), and as `rispecs/attention-and-rulings/` § 5 specifies: each answer to an ask she raised is kept as a ruling, and when the rulings on one kind of ask agree, the person may let her decide that kind alone. Such an act is recorded with `delegation.kind: "earned"` and the rule that allowed it. This needs that specification's ledger, which is not built, so on 2026-11-21 nothing of hers can be earned. The eleven items of section 3 never become earned.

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

Where a door holds it, she relies on the door. Where only a rule holds it, she holds the act herself and raises an ask. Each such door is named in `STATUS.md` as work for the implementation.
