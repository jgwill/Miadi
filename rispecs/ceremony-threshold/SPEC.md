# Ceremony threshold

What this enables: a person works in several ceremonies, each with its own witnesses and its own norms, and nothing said in one is carried into another unless the person lays it at a threshold. The person's own agent holds that threshold. When a feeling rises during work, the person can pass to their hearth with that agent and come back exactly where they were.

Tracking: jgwill/Miadi#1184. The birthplace of a session whose launch names an episode and no ceremony is specified apart, in jgwill/Miadi#1185, and is not decided.

## Desired Outcome

- Every session is born in exactly one ceremony, and its first participation carries the origin mark "born here".
- A ceremony's type says whether witnesses are restricted in it. That fact sets how a session born there joins another ceremony.
- Every join crosses a threshold. The agent at the root reads the norms of both ceremonies, and the person decides.
- A threshold branch is a new session started from one laid intention. It holds nothing else of the session it comes from.
- Each person has one agent at the root, whose instruction files are in four layers kept in four spaces.
- A rising feeling is met by a signal, each signal creates an event, and the person stays or passes to the hearth by a preference they set.
- What is said in the hearth stays in the hearth.

## Current Reality

Measured on 2026-12-03 on gaia, at jgwill/Miadi `d824973b`.

- **No session names a ceremony.** The binding line (`terminal_bindings.jsonl`) has no field for one. Of 210 sessions started new since 2026-11-26, 198 carry an episode only through `MIADI_CHRONICLE_PROD_EPISODE`, a variable exported in every shell, 2 take one from their folder, and 10 have none.
- **A launch names a team.** `mct new <team> <session>` has no argument for a ceremony. Ava reports that Guillaume and Jerry named on 2026-12-02 that what the kit calls teams are ceremony types.
- **The one way to make a session from another copies it.** The fork of the kit's `session-fork` skill carries the whole conversation of its parent. A mission launch (jgwill/miadi-orchestration-kit#84) starts a new session from one written prompt.
- **The participation record is proposed, not built.** jgwill/Miadi#1172 and the Episode 583 drawing (miadi-chronicle://583, `diagrams/sessions-in-a-ceremony.erdf.json`) hold it. jgwill/Miadi#1124 holds the build steps, and its decisions RS1 to RS5 belong to the Episode 583 circle.
- **No person has a circle of their own yet.** jgwill/Miadi#1166 and jgwill/medicine-wheel#189 are open, so no hearth exists.
- **An episode has a main ceremony** when it was minted through the door (jgwill/Miadi#867). It is a `talking_circle` and carries no ceremony type.
- **A ceremony already has a `type` on the wheel, and it means something else.** `CeremonyLog.type` in `@medicine-wheel/ontology-core` is `smudging`, `talking_circle`, `spirit_feeding`, `opening` or `closing`: the form of the gathering. `../medicine-wheel/ceremony/ceremony-type.spec.md` (jgwill/Miadi#647) uses "ceremony type" for the one declaration of what a ceremony record is. The three types the mails name (create, build, going within) are a second axis, and they exist in the mails only.
- **No agent at the root exists**, and no instruction file is organised in layers.
- **Facts already travel as events.** The ledger of Episode 548 (miadi-chronicle://548, `/srv/miadi/events` on gaia) receives one CloudEvent per fact, and `../events/` specifies the spine and the subscriptions. No broker is chosen.
- **Songbird** is `@miadi/songbird` 0.1.2 with `@miadi/songbird-ui` 0.1.1. It keeps a sung phrase as a MIDI take and reads its key and intonation. It does not read the tone of a person at work.
- **One threshold branch exists, made by hand.** The Mia seat that wrote these files was born on 2026-11-30 from one brief written for one correspondent, and held nothing else of its parent.

## Structural Tension

Today a session belongs to no ceremony, and the only way to carry work from one session to another copies everything that was said. The resolved model gives each session one birthplace and lets only a laid intention cross to another ceremony, with the person's own agent reading both sides. Each part below resolves one piece of that tension, and none of it is built.

## Rules given

G stands for given. jgwill/Miadi#1185 uses the same codes for G1 to G6.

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

> **Ava's deliverable lands here:** the updated glossary. Until it arrives, the table holds the words of her glossary of 2026-12-03 (jgwill/Miadi#1184) that these files use, and the words mail uid 327 adds.

| English | French, as the mails write it | meaning here |
|---|---|---|
| Ceremony type | type de cérémonie | An abstract record met only through its ceremonies. It carries a purpose, a companion, tools, an entry protocol, and rules of witness and sharing. It is not the `type` field a ceremony has on the wheel today (Q18 in `STATUS.md`) |
| Ceremony | cérémonie | A gathering that is held, an instance of a type |
| Hearth | foyer, cérémonie par défaut | The first ceremony of a person's own circle, and the default birthplace |
| Participation | siège (participation) | The one link between a session and a ceremony. The record is named `Participation`, because "seat" already names a person's place in a circle |
| Origin mark "born here" | marque d'origine « née ici » | Distinguishes the participation where the session was born |
| Encounter instruction | consigne de rencontre | How an agent receives the session when it meets it there. Layer 4 |
| Threshold | seuil | The moment a session meets a ceremony it was not born in |
| Laid intention | intention déposée (prière) | What is said at the threshold. The source of the description and of the encounter instruction |
| Threshold branch | embranchement, ramifier | The birth of a new session in the ceremony joined, from a laid intention. Not the kit's fork |
| Parent session | session parente | The session a threshold branch comes from |
| Agent at the root | agent à la racine | The person's own agent. It lives in the hearth and holds the threshold |
| Layer, space | couche, espace | One of the four kinds of instruction file of the agent at the root, and the place it is kept |
| Signal | signal | What tells that a feeling rises: the word, the tone, the person's decision |
| Hearth passage | passage au foyer, bifurquer | Going to the hearth with one's agent and coming back exactly where one was. Not a threshold branch |
| Use preference | préférence d'utilisation | What the person wants at a signal: stay, turn aside to the hearth, ask each time |
| Contextual integrity | intégrité contextuelle | Information moves well when it respects the norms of the place it was born in (Helen Nissenbaum, 2004) |
| Differentiation of self | différenciation du soi | Knowing where I end and the other begins (Murray Bowen) |

## How the parts compose

| part | holds | rules |
|---|---|---|
| `01-birth-and-threshold.spec.md` | where a session is born, the mark, the two ways to join, the threshold | G1 to G5 |
| `02-agent-at-the-root.spec.md` | who holds the threshold, and from which files | G6, G7, G9 |
| `03-signals.spec.md` | what starts a hearth passage | G8 |
| `04-use-preference.spec.md` | what the person wants at a signal | G9 |
| `05-scenario-from-feeling-to-return.spec.md` | the four parts above, in one sequence | G8 to G10 |
| `ceremony-threshold.erdf.json` | the records all five name | all |

The birth (01) fixes which side of a threshold a session starts on. The agent (02) is present at every threshold of 01 and at every signal of 03. A signal (03) and the preference (04) together decide whether the person stays or passes to the hearth, and the scenario (05) tells that passage from end to end.

## Not specified here

- **The birthplace when a launch names an episode and no ceremony.** jgwill/Miadi#1185 holds two scenarios. Until one is retained, G2 stands: the hearth.
- **What a threshold branch holds at birth besides the laid intention** (Q3 of jgwill/Miadi#1184).
- **The fourth ceremony type**, expected from Jerry.
- **The text of the hearth layer's accompaniment.** Ava's mail of 2026-12-03 names the Eight Feelings of the red road as its resource. The factory holds no text of them, so the teaching is named and not written.
- **The drum gesture of the musical companion.** Mail uid 327 notes it as a fourth signal in exploration: a possibility, not a specification.
- **RS1 to RS5 of jgwill/Miadi#1124.** They belong to the Episode 583 circle. These files meet RS1, RS4 and RS5 and decide none.
- **What an account relation of jgwill/Miadi#1164 shows of a session born in the hearth.**
