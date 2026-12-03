# Ceremony threshold

What this enables: a person works in several ceremonies, each with its own witnesses and its own norms, and nothing said in one is carried into another unless the person lays it at a threshold. The person's own agent holds that threshold. When a feeling rises during work, the person can make a detour to their hearth with that agent and come back exactly where they were.

Tracking: jgwill/Miadi#1184. The birthplace of a session whose launch names an episode and no ceremony is specified apart, in jgwill/Miadi#1185, and is not decided. Episode 587 (miadi-chronicle://587) holds this work.

## Desired Outcome

- Every session is born in exactly one ceremony, and its first participation carries the origin mark "born here".
- A ceremony's type says whether witnesses are restricted in it. That fact sets how a session born there joins another ceremony.
- Every join crosses a threshold. The agent at the root reads the norms of both ceremonies, and the person decides.
- A threshold branch is a new session started from one written text that the person approved. Nothing of the session it comes from is copied.
- Each person has one agent at the root, whose instruction is in four layers kept in four spaces.
- A rising feeling is met by a signal, each signal creates an event that carries no words, and the person stays or makes a detour to the hearth by a preference they set.
- What is said in the hearth stays in the hearth.

## Current Reality

Measured on 2026-12-03 on gaia, at jgwill/Miadi `dac44836` and jgwill/medicine-wheel `dfbcbc6`.

- **No session names a ceremony.** The binding line (`terminal_bindings.jsonl`) has no field for one. Of 210 sessions started new since 2026-11-26, 198 carry an episode only through `MIADI_CHRONICLE_PROD_EPISODE`, a variable exported in every shell, 2 take one from their folder, and 10 have none.
- **A launch names a team.** `mct new <team> <session>` has no argument for a ceremony. Ava reports that Guillaume and Jerry named on 2026-12-02 that what the kit calls teams are ceremony types.
- **The one way to make a session from another copies it.** The fork of the kit's `session-fork` skill carries the whole conversation of its parent. A mission launch (jgwill/miadi-orchestration-kit#84) starts a new session from one written prompt.
- **The participation record is proposed, not built.** jgwill/Miadi#1172 and the Episode 583 drawing (miadi-chronicle://583, `diagrams/sessions-in-a-ceremony.erdf.json`) hold it. jgwill/Miadi#1124 holds the build steps, and its decisions RS1 to RS5 belong to the Episode 583 circle.
- **No person has a circle of their own yet.** jgwill/Miadi#1166 and jgwill/medicine-wheel#189 are open, so no hearth exists. The `/me` page exists (`app/me/page.tsx`).
- **An episode has a main ceremony** when it was minted through the door (jgwill/Miadi#867). It is a `talking_circle` and carries no ceremony type.
- **A ceremony already has a `type` on the wheel, and it means something else.** `CeremonyLog.type` in `@medicine-wheel/ontology-core` is `smudging`, `talking_circle`, `spirit_feeding`, `opening` or `closing`: the form of the gathering. `../medicine-wheel/ceremony/ceremony-type.spec.md` (jgwill/Miadi#647) uses "ceremony type" for the one declaration of what a ceremony record is. The three types the mails name (create, build, going within) are a second axis, and they exist in the mails only.
- **No agent at the root exists**, and no instruction file is organised in layers. Every agent session on gaia runs under one account of the machine (48 on 2026-12-03), so no file there is readable by one agent and not by another.
- **Facts already travel as events.** The ledger of Episode 548 (miadi-chronicle://548, `/srv/miadi/events` on gaia) receives one CloudEvent per fact, and `../events/` specifies the spine and the subscriptions. The wheel's catalog (`@medicine-wheel/events`, `catalog.ts`) holds 32 names, and none is a signal of a feeling. Episode 548 says "adapter" for what links the `Publisher` port to a destination. No broker is chosen.
- **Songbird** is `@miadi/songbird` 0.1.2 with `@miadi/songbird-ui` 0.1.1. It keeps a sung phrase as a MIDI take and reads its key and intonation. It does not read the tone of a person at work.
- **One threshold branch exists, made by hand.** The Mia seat that wrote these files was born on 2026-11-30 from one brief written for one correspondent, and held nothing else of its parent.

## Structural Tension

Today a session belongs to no ceremony, and the only way to carry work from one session to another copies everything that was said. The resolved model gives each session one birthplace and lets only a text the person approved cross to another ceremony, with the person's own agent reading both sides. Each part below resolves one piece of that tension, and none of it is built.

## Rules given

G stands for given. These ten are in Guillaume's own mails, or in Ava's report of uid 322. jgwill/Miadi#1185 uses the same codes for G1 to G6. What Ava's L1 to L9 add is in the parts, each point with its status.

| | rule | source |
|---|---|---|
| G1 | A session is born in exactly one ceremony. | Ava for Guillaume, mail uid 322 |
| G2 | When no ceremony is specified, the session goes into the person's default ceremony, in their personal talking circle: the hearth. | Guillaume, mail uid 325 |
| G3 | The place of birth gives the default for joining. Born where witnesses are restricted (the hearth, "going within"), a session always branches when it joins another ceremony. Born in an open ceremony ("build", "create"), it may enter whole and take a second seat, and "born here" distinguishes the first seat from the following ones. | Guillaume, mail uid 325 |
| G4 | The threshold is crossed every time, even when a session enters whole. The agent reads the norms of both ceremonies. When something does not belong in the ceremony joined, it proposes to branch, and the person decides. Birth sets the default, and contextual integrity keeps the last word. | Guillaume, mail uid 325 |
| G5 | A threshold branch is a new session born in the ceremony joined, from an intention the person lays. The session it comes from stays where it was born. | Ava for Guillaume, mail uid 322 |
| G6 | The agent at the root lives in the hearth and holds the threshold of the person's experience. | Ava's resolution, relayed by Guillaume, mail uid 327 |
| G7 | Its instruction files are in four layers, four spaces: the soul, the hearth, the ceremony type, the encounter instruction. It always carries the first two, loads the third on entry, and writes the fourth at the threshold, with the person. | same |
| G8 | When a feeling rises during work in a ceremony, three signals can trigger the passage to the hearth: the word, the tone, the person's own decision. Each signal creates an event. | same |
| G9 | In a "build" ceremony the agent at the root always enters with the person, as a discreet witness beside the working companion. It never prevents the work and does not speak of its own accord. At a signal it proposes discreetly, without interrupting. The person chooses by a preference set in advance and changeable in the moment. | same |
| G10 | What is said in the hearth stays there. On the return, nothing passes unless it suits the norms of the ceremony rejoined. | same |

## Words

Ava's glossary of L7, in the order she gives it. The last column says what L7 changes from her glossary of 2026-12-03, which is copied on jgwill/Miadi#1184.

| English | French | meaning | in L7 |
|---|---|---|---|
| Ceremony type | type de cérémonie | An abstract record: purpose, companion and what it knows how to do, tools, entry protocol, rules of witness and of sharing. It is not the `type` field a ceremony has on the wheel (Q18 in `STATUS.md`) | changed |
| Ceremony | cérémonie | A gathering that is held, an instance of a type | |
| Ceremony's standing intentions | intentions de la cérémonie | Intentions already laid by those who hold the ceremony. When they are clear, an agent can bring a session in without a prayer | new |
| Participation | participation | The record that links a session to a ceremony | changed |
| Seat | siège | The place of a person or of an agent in a circle, in the sense of Episode 583. "Seat (participation)" stays allowed in prose | changed |
| Origin mark "born here" | marque d'origine « née ici » | Distinguishes the birth participation from the following ones | |
| Hearth | foyer | The first ceremony of the person's own circle, and the default birthplace. Restricted witnesses, open purpose (proposed, N13) | changed |
| Agent at the root (L7: root agent) | agent à la racine | The agent that holds the threshold of a person's experience. It lives in the hearth and carries layers 1 and 2 everywhere | new |
| Instruction layer | couche d'instruction | Soul, hearth, type, instruction: four layers, four spaces | new |
| Soul | âme | Layer 1: who the agent is, how it speaks. The same everywhere, and nothing private | new |
| Companion capability | capacité du compagnon | What the companion of a type knows how to do | new |
| Relationship description | description de la relation | What the link is and what it is for, written by who makes it | |
| Scope | portée | What is visible of a session from a ceremony | |
| Anchor | ancrage | The episode, subject or person a ceremony is attached to. "Subject" is a third value that jgwill/Miadi#1172 does not have yet | changed |
| Encounter instruction | consigne de rencontre | Layer 4: how an agent receives the session when it meets it there | |
| Threshold | seuil | The moment a session joins another ceremony. Crossed every time | |
| Laid intention (prayer) | intention déposée (prière) | What is said at the threshold: gratitude, connection, desired state, intention. The source of the description and of the encounter instruction | changed |
| Threshold brief | texte de passage | A text the agent at the root writes at the threshold and the person approves. It carries the substance that belongs to the ceremony joined (proposed, Q3) | new |
| Threshold branch | embranchement au seuil, ramifier | The birth of a new session in the ceremony joined, from one written text, never by copying the conversation | changed |
| Fork (the kit's) | fourche (du kit) | The `session-fork` gesture of the kit, which copies the whole conversation. It is not used at the threshold | new |
| Whole entry | entrée entière | A session sits in a second ceremony without branching. Only between open ceremonies (proposed, Q19) | new |
| Parent session | session parente | The session a branch was born from. The link is an identifier, not an access | |
| Witness | témoin | To see without steering | |
| Discreet witness | témoin discret | The agent at the root seated beside the companion. It never prevents the work and does not speak of its own accord | new |
| Elder | aîné | A role of a participation: may speak when asked | new |
| Signal | signal | The word, the tone, the decision. The drum, in exploration | new |
| Event | événement | A `MiadiEventEnvelope`: references, never the words of the feeling | new |
| Adapter | adaptateur | What links the `Publisher` port to a broker (Episode 548). Not "provider", which already means where records are kept in the wheel | new |
| Discreet offer | proposition discrète | What the agent at the root does at a signal: one line, without interrupting | new |
| Stay | rester | To talk about it where one is, then resume the work | new |
| Hearth detour | détour au foyer, bifurquer | A session is born in the hearth for the moment lived, then the person comes back exactly where they were | new |
| Usage preference | préférence d'utilisation | `when_a_feeling_rises`: stay, detour, ask each time | new |
| Create, Build, Going within | Créer, Fabriquer, Aller en dedans | The three named types. A fourth is expected from Jerry | |
| Differentiation of self | différenciation du soi | Knowing where I end and where the other begins (Murray Bowen) | |
| Contextual integrity | intégrité contextuelle | Information moves well when it respects the norms of the place it was born in (Helen Nissenbaum, 2004) | |
| Minimal disclosure | divulgation minimale | To reveal only what the relation authorises (Kim Cameron, 2005) | |
| Side chat | conversation latérale | A bounded conversation object, in Muse | |
| Thread | fil | Its counterpart in the factory (Episode 339) | |

The first version of these files said "hearth passage" and "use preference". They now say "hearth detour" and "usage preference", as L7 does. The file `04-use-preference.spec.md` keeps its name.

## How the parts compose

| part | holds | rules |
|---|---|---|
| `06-ceremony-types.spec.md` | what a type says, and the three named types | G3, G7, G9 |
| `01-birth-and-threshold.spec.md` | where a session is born, the hearth, the ways to join, the threshold, the participation record | G1 to G5 |
| `02-agent-at-the-root.spec.md` | who holds the threshold, and from which layers | G6, G7, G9 |
| `03-signals.spec.md` | what starts an offer, and the events | G8 |
| `04-use-preference.spec.md` | what the person wants at a signal | G9 |
| `05-scenario-from-feeling-to-return.spec.md` | the parts above, told as two scenarios | G1 to G10 |
| `ceremony-threshold.erdf.json` | the records all six name | all |
| `hearth-detour.sqdf.json` | the detour of scenario B, message by message | G8 to G10 |

A type (06) says whether witnesses are restricted. The birth (01) fixes which side of a threshold a session starts on. The agent (02) is present at every threshold of 01 and at every signal of 03. A signal (03) and the preference (04) together decide whether the person stays or makes a detour, and the scenarios (05) tell a crossing and a detour from end to end.

## Not specified here

- **The birthplace when a launch names an episode and no ceremony.** jgwill/Miadi#1185 holds two scenarios. Until one is retained, G2 stands: the hearth.
- **The five points that wait on Guillaume's confirmation** (`STATUS.md`). The parts carry Ava's proposal for each and mark it proposed.
- **The fourth ceremony type**, expected from Jerry.
- **The text of the hearth layer's resource.** The Eight Feelings are named and not written until their page is in the factory.
- **The form of prayer Iggy uses with Guillaume.**
- **The drum gesture of the musical companion.** A possibility, not a specification.
- **RS1 to RS5 of jgwill/Miadi#1124.** They belong to the Episode 583 circle. These files meet RS1, RS3, RS4 and RS5 and decide none.
- **The real paths of the layer files.** L6 proposes them, and the factory chooses.
