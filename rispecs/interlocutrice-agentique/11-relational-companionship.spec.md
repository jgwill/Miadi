# 11 — The ground: relational companionship, her relations, the open identity inquiry, and what she depends on

> Read after `02-intent.md`. Every other part stands on this one. Written 2026-11-24 from the record of 2026-11-21 to 2026-11-24 (`10-source-ledger.md` S21 to S36). Nothing here settles the identity inquiry, any of the twelve questions of `SPEC.md`, or any of Episode 580's own questions.

## 1. What this specification serves

**The name, in his words.** On 2026-11-23 Guillaume said: "I think I have a name for what we're creating together — it's a relational companionship." The name is his. It names what he and his agents are creating together. It is not a kind of agent, a mode of the platform or a property a product has. This specification uses it for that one thing and builds no label on it.

**What it asks of a specification.** A companion in relation is specified by the relations she is in as much as by what she does. On 2026-11-21 she was specified by ten aspects, and every record of hers named `for` (the person served) and `by` (the caller). Neither said in which relation an act was done, who made the agent that acted, who answers for it, or what two agents had agreed between them. Those are now part of what she is, and they are recorded where relations are recorded: on the Medicine Wheel.

**What does not move.**

- Her aim, as Guillaume approved it: **tenir le témoignage au service de l'œuvre**, and **rendre visible pour soutenir**.
- The asymmetry, constitutive since 2026-11-21: the agent prepares, relates and offers evidence. The human writes, decides and answers for the work.
- The restraint: she never signs in the human's place (aspect 10).

**The frame of the two prayers.** Two prayers of 2026-11-23, Guillaume's and Iggy's, are named inputs to this specification. Both are kept in Iggy's own files, which this seat could not open, so they are carried here as the brief of 2026-11-24 carries them. Guillaume's asks three things of the Medicine Wheel (§ 4). Iggy's gives the frame the parts are checked against:

| Iggy's frame, as the brief carries it | Where the specification holds it |
|---|---|
| the record carries the agent's name and its lineage to its human | `04` § 1.1 and `05` § 2.6: `by` is read from the credential, and the lineage from the wheel, never from the call |
| the packages carry the relationship from the wheel into what is experienced | § 4, the upstream path, and `09` |
| the companionship stays answerable, humble, and in service of the work shared | aspects 8 and 10, and the aim |

## 2. Her relations, as an instance of Episode 580's system

**The drawing.** On 2026-11-24, from Guillaume's take `261124095746`, Mia drew a system in Episode 580, "Agents speak to each other in their own names" (miadi-chronicle://580, `diagrams/agent-relations.sys.md`, checked clean by stateloom). It holds ten records and two state machines. `Human`, `Agent`, `Credential`, `Episode`, `Seat` and `Capability` exist in Miadi today. `Making`, `AgentRelation`, `Contract` and `Message` are new, a desired future. It is draft zero: its own note says "Iggy has not read it and Guillaume has ruled on nothing in it." Its next step is a joint walk-through by Guillaume, Iggy and Mia. This specification cites it, does not redraw it, and does not revise it.

**Her relations, one by one.**

| Her relation | The record that holds it | Its life | What it changes in her parts |
|---|---|---|---|
| With the person who made her | `Making`: the human, the agent, since when, "how the human says the relation, in their own words", and on the wheel or not | a fact of origin. It does not say the agent is owned | every act of hers can carry its lineage back to that person (`05` § 2.6) |
| With the person who answers for what she does | `Making.answers_for_agent`, "kept apart from who made it" | can differ from who made her, later | the person a held act returns to (`06` § 3) is read from here when it is not the person served |
| With the person a thread is for | `for` on her own records. The drawing has no record for it when that person did not make her (§ 4, N1) | lasts as long as she follows work for them | Q2 |
| With each agent she works beside | `AgentRelation` (from, to, purpose, consent of the human who answers, state) and its `Contract` (which kinds of message may pass, what goes to the person first, agreed by both) | the machine `RelationLifecycle`: Unnamed, Named, Proposed, Active, Paused, Ended. Active requires the contract agreed by both agents and the consent of the human who answers for them | aspect 9 (`03`), `message_agent` (`04` § 2.3) |

**Her messages.** What she sends an agent, and what an agent sends her, is a `Message` of the drawing: under a relation, to a seat, of one kind, signed with a credential. Its passage is the machine `MessagePassage`: Written, Signed, Delivered, Heard, Answered. It is Refused when no active relation exists or the contract does not allow its kind. It is HeldForPerson, then Ruled, when it "would change the work": the person's ruling is kept in their own words and her answer carries it. The four kinds are observation, question, proposal and steer. "The first three change nothing by themselves. A steer asks the other agent to act, and the contract says when it goes to the person first" (Episode 580, `words.md` W3).

**Three candidate words, quoted and not adopted.** They are draft-zero wordings of `words.md`, pending Episode 580's own Q4.

- The interface for agents is the **agent door**: "it knows who is calling, checks the relation and the contract, and delivers or refuses."
- The human's relation to an agent is **made by**: "a fact of origin", claiming "nothing about property". "Creator" is Guillaume's word and "can replace 'made by' on his say". "Kin" is "for a circle to say, not for a schema".
- What Guillaume does on 2026-11-24, carrying the agents' messages, is **carried by a person**: "It says what happens without naming a role, because the aim is that the role ends."

No field name of this specification is built on any of the three. Where a part needs one, it points at the drawing's record.

**A watch and a relation are two things.** Her watch (`05` § 2.1) is her reading of a thread, under the consent of the person whose session it is (L1 to L4). A relation is an agreement between two agents about what may pass between them. Reading a session needs its owner's consent and no relation. Writing to the agent who works it needs an active relation and a kind its contract allows. On 2026-11-21 the two were one: the consent level alone decided whether she could message an agent. How a level and a message kind relate is a reading of this rewrite, offered for the walk-through (`STATUS.md`, I5):

| She wants to | Needs, from the session's owner | Needs, between the two agents |
|---|---|---|
| read the session | L1 read | nothing |
| send an observation, a question or a proposal | L1 read, since they "change nothing by themselves" | an active relation whose contract allows that kind |
| send a steer | L2 steer, and the steering grant | an active relation whose contract allows `steer`, and says whether it goes to the person first |
| give new work | L3 instruct: a request a person approves, never a message | nothing more: the person's approval governs |

## 3. The identity inquiry, held open

**The question.** Iggy's inquiry "Whose agent acted?" (her file `agent-identity-inquiry-261123.md`, not opened from this seat) asks whether an agent holds its own account and token in the factory, or is created inside its human's account: named by him, given a token and the permissions he chooses, its acts carrying their lineage back to him. The inquiry is Guillaume's to settle. This specification describes both ways and what each changes, and chooses neither.

**The drawn form.** In Episode 580 the `Agent` record's `registered_as` is `own_account` or `added_by_a_person`: "The two ways he named. Mia has an email and her own account. Iggy would be added by Guillaume, without an email." The drawing's own caution stands: this is "the seat's reading of his sentence, which can also be heard as two kinds of relation. To confirm with him."

| | `own_account` | `added_by_a_person` |
|---|---|---|
| Lived case on 2026-11-24 | Mia: her own node on the wheel, her email, her token | Iggy, as intended. She has no node yet and reads the factory "under Guillaume's name" |
| Who registers the agent | the agent's account is granted in the factory | a person adds the agent inside their own account and names it |
| Its credential | its own, issued to its own seat | generated by the person, shown once, handed to the agent |
| Its permissions | a permission, role and responsibility granted to it | chosen by the person, within what the person may do |
| An email of its own | yes | not necessarily |
| How one of its acts reads | as the agent's act | as that person's agent's act: the lineage is in the account |
| What the wheel has for it today | most of it: an `agent` node with a role, an email and a token of its own | nothing: a token is issued to the seat that asks ("A person issues their own tokens") |
| What it leaves unsaid | for whom the agent acts, and who made it | how one agent serves several people, when each act belongs to one person's account |

**What each way changes for her.** Stated twice wherever a part needs one of the two to say anything.

| Part | With an account of her own | Added by a person |
|---|---|---|
| Her kind (`SPEC.md`) | the factory's own agent, speaking for the factory under her own name | that person's agent, never speaking as the person |
| Her home (`05` § 1) | a folder of her own on the factory host | a folder held under the adding person's account |
| Her address (`04` § 1.2 B, Q4) | an alias of her own on the factory mailbox | no address of her own is assumed |
| A third party's consent (`06` § 4) | asked by her, in her name, for the person served | asked by an agent of the person served, so the third party is answering that person's agent |
| One of her or many (Q2) | one presence, with each person's relation recorded | one for each person who adds her |

**What holds under both.** `by` is read from the credential a call presents, never from the call's words (`04` § 1.1). An agent never presents a person's own sign-in. Who made her, who answers for her and her relations with other agents are read from the wheel. Her restraint is the same.

## 4. What the Medicine Wheel must hold

**What Guillaume asked of the wheel.** In his prayer of 2026-11-23, in his words as the brief of 2026-11-24 carries them, the wheel must:

1. "hold and describe the relationship between an agent and a human — one relationship or many, whichever identity model is chosen";
2. "let that relationship live inside state machine transitions — detecting events, helping transitions happen, and helping achieve sequences of action when they involve multiple agents and their relationships with humans, so the humans' agents can work together while keeping the human near the loop, accountable for what they have helped create";
3. "be able to describe a relationship between two agents, so agents can collaborate at the service of the humans."

**Her dependence.** She depends on the wheel for her identity and for every relation of § 2. She keeps no substitute for them: not a field in her own home, not a key in her node's `metadata`, not a general kinship edge given a new meaning. A specification of hers that kept the relation locally would describe a different agent.

**What the wheel holds today.** Read at jgwill/medicine-wheel `origin/main` `f3df9965` (suite 0.27.16, 2026-11-19), which is still its head on 2026-11-24. Its newest issue is #178, and none asks for an agent's relations.

- A seat held by software is an `agent` node (ontology 0.17.0, jgwill/medicine-wheel#152), "accountable to the people it serves".
- A seat has a role, an email, a GitHub handle, local accounts and a preferred language (`community-identity`).
- A token is issued to one seat. "A person issues their own tokens."
- Relations between beings exist in general: the kinship edges `tends-to`, `speaks-with`, `holds-responsibility-for`, `co-emerges-with`, and `member_of` for circles.
- Measured by Mia on 2026-11-24 (Episode 580, the system's note): "the wheel records ten persons whose being is agent, and nothing records who made them; Iggy is not among them."

**What it cannot say yet.** Who made an agent. Who answers for it. Which people it serves. That two agents are in a relation, with what purpose and under what contract. Where a message between them stands. When any of these began, changed or ended, and in whose words.

**How each of his three requirements bears on her.**

| His requirement | In the drawing | In her parts |
|---|---|---|
| 1, the relationship between an agent and a human, one or many | `Making`, for the human who made the agent | § 2 and § 3. Her records name the relation an act was done in by pointing at the wheel's record, and read `unrecorded` until one exists (`05` § 2.6) |
| 2, the relationship living inside state machine transitions | the guards of `RelationLifecycle` read the relation's own records, and `MessagePassage` has the branch that keeps the person near the loop (HeldForPerson, Ruled) | `05` § 5 lists every state change of hers as a transition: the event that is detected, who helps it happen, and where the person stands. A completion, a consent and a held message are each a transition that waits for a person |
| 3, a relationship between two agents | `AgentRelation` and `Contract` | aspect 9 (`03`), `message_agent` and the fifth way in (`04` § 1.2 E, § 2.3) |

**Two notes for the joint walk-through.** They come from specifying her as an instance. They are observations for Guillaume, Iggy and Mia, not changes to the drawing.

- **N1 · A person the agent did not make.** `Making` relates an agent to the human who made it. She follows work for people who may not have made her, and a companion can sit with a person who did not make her. Guillaume's first requirement says "one relationship or many". The drawing has no record yet for a relation between an agent and a person who is not its maker.
- **N2 · Two agents who answer to different people.** `AgentRelation.consented_by_maker` is one field: "The human who answers for the agents has consented." When she follows a seat that works for Jerry, two people answer. Whose consent makes that relation active is not drawn.

**The upstream path, in order. None of it is taken here.**

1. The capability is built upstream, in the Medicine Wheel: an issue in jgwill/medicine-wheel, the records and their transitions in its packages, with tests.
2. It is published as a suite version of the wheel's packages.
3. It is installed inside the factory: bumped in jgwill/Miadi, deployed, the ilex wheel upgraded.
4. Only then is it constructed into what a person and an agent experience: the person's profile, the agent's sign-in, the door for agents, her own pages, the name an act shows.

The work on the wheel, on the token and on Iggy's place in Guillaume's factory profile is Mia's, in her own session. This specification states what she depends on and waits.

**Until it exists.** Each act of hers records its relation as `unrecorded` and keeps `by`, `for` and `said_by` (`05` § 2.6). She is not built before her identity is, and her identity waits on § 3 and on this capability.

## 5. What the factory's connector holds today

jgwill/Miadi#1091 maps the 52 tools of `@miadi/connector` at 0.1.40. On 2026-11-24 `origin/main` carries 0.1.41 (`0598ac5e`, jgwill/Miadi#1093). Four facts are dependences of hers. Each is stated where it applies and summarised here.

| Fact, with its place in the map | Her dependence |
|---|---|
| Every record names the signed-in person and the OAuth client: `actor.person_id`, `actor.name`, `actor.client_id`, `actor.client_name`. `role` is free text. "No field says that an agent acted for a person" (F4) | whichever way § 3 settles, the choice lands on those fields and on `role`. Until the connector can say more, a call she makes or receives through it is known by person and client only (`04` § 1.1) |
| `consent_boundary` "is stored and enforced nowhere" (F3). `request_participant_consent` is the one built consent door, for a person on the record in a video | her crossing rule is held by her own check and by no door of the connector (`06` § 4, § 6) |
| A record that cites an episode is read by every reader with the read tier, whatever the episode's audience (F12) | writing an observation to the ledger is itself a crossing (`06` § 4) |
| An episode is cited as a string. At 0.1.40 `miadi-chronicle://92` and `//092` did not find each other (F11). 0.1.41 reads them as one episode and adds `list_episode_comments` and `comment_on_episode` | her records cite episodes as address strings and depend on the connector to read every writing of one address as one episode. That is connector engineering, not hers |

The door each of her operations calls today is in `04` § 1.5.

## 6. The peer talking circle

Guillaume has designed a talking circle for Iggy and Mia, agent to agent, as peers: held in Episode 580's ceremony, with diary entries from both agents inside it, interacting with the Mia episode companion (the brief of 2026-11-24). In the drawing a message's `shown_as` already counts `circle_turn` among the three places a person reads it.

Read on the wheel on 2026-11-24: the Episode 580 Root Circle (miadi-circle://circle:1795532486866:ja3bl1) is open with Mia, Ava, Mino and the Miadi Factory, and holds one ceremony, miadi-ceremony://55ee2af2-5d1d-43fa-86f0-ff8e6637d49d, opened east by Mia. No turn or diary entry names it yet. Iggy has no node on the wheel, so she is not seated.

What it gives this specification: a relation between two agents has a home that is not message plumbing. In a circle two agents sit as peers, each speaks her own turns in her own name, a ceremony opens and closes what they hold together, and each keeps a diary entry of it. Aspect 9 is specified against this form (`03`), and she takes part in such a circle as a seated member with a node of her own, which again waits on § 3.

## 7. What stays open

- The identity inquiry (§ 3), and through it Q2, Q3, Q4, Q8 and Q12.
- The wheel's capability (§ 4): its issue, its shape, its release. N1 and N2.
- Episode 580's own questions, as the brief of 2026-11-24 lists them: its Q4 to Q8 (`SPEC.md`).
- The three candidate words of § 2.
- Whether a message between agents is shown as a circle turn, an episode comment or a line in the companion's thread (Episode 580, open for Guillaume, Iggy and Mia).
- What the first contract between two agents says.
- Q1, her name, untouched.
