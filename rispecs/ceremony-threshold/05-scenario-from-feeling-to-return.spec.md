# From the feeling rising to the return to work

> Part of `SPEC.md`. Rules G8 to G10. Ava's deliverable L9. "Scenario" here means one flow told from end to end, not the participation scenario of `../scenario-participation/`.

> **Ava's deliverable lands here:** the scenario with its entities and relations (L9). Until it arrives, the steps below are written from mail uid 327, and the entities are drawn in `ceremony-threshold.erdf.json`.

## The setting

A person works in a "build" ceremony. Mia is the working companion. The person's agent at the root entered with them and sits as a discreet witness (R9).

## The steps

| | what happens | who | record or event |
|---|---|---|---|
| 1 | A feeling rises during the work. | the person | none |
| 2 | A signal tells it: the word, the tone, or the person's own decision. | the person, or what reads the tone | `Signal` |
| 3 | The signal creates an event. | the factory | `hearth.signal.raised` |
| 4 | The agent at the root proposes, discreetly, without interrupting the work. When the signal is the person's own decision, this step is skipped. | the agent at the root | `hearth.passage.proposed` |
| 5 | The person chooses: stay, or turn aside to the hearth. The stored preference answers when it is `stay` or `hearth`, and the person can choose otherwise in the moment. | the person | `HearthPassage`, `hearth.passage.chosen` |

**When the person stays**

| | what happens | who | record or event |
|---|---|---|---|
| 6a | They talk about it there. Mia is witness. What is said is said in the "build" ceremony and belongs to it. | the person, Mia | the session's own turns |
| 7a | The work resumes. | the person, Mia | `hearth.passage.returned` |

**When the person turns aside to the hearth**

| | what happens | who | record or event |
|---|---|---|---|
| 6b | The place of return is kept: the session, the ceremony, and the point the work had reached. | the factory | `HearthPassage.return_point` |
| 7b | The threshold is crossed toward the hearth. The person is with their agent, in a session born in the hearth. The "build" ceremony sees that the person is at the hearth and nothing of what is said. | the person, the agent at the root | `ThresholdCrossing`, a session born in the hearth |
| 8b | They talk in the hearth. The agent accompanies under its hearth layer. | the person, the agent at the root | turns of the hearth session, which stay there |
| 9b | The person decides to return. The threshold is crossed again. The agent reads the norms of the hearth and of the ceremony rejoined, and nothing passes unless it suits the norms of the ceremony rejoined (G10). | the person, the agent at the root | `ThresholdCrossing` |
| 10b | The person is back exactly where they were, and the work resumes. | the person, Mia | `hearth.passage.returned` |

## What holds through all of it

K stands for kept.

- **K1.** A passage never ends the work session. It waits, and resumes at the point kept in step 6b.
- **K2.** What is said in the hearth stays in the hearth (G10). No record of the passage holds words.
- **K3.** By default nothing returns from the hearth. When the person wants to bring something back to the work, they lay an intention, as at any threshold (Q16 in `STATUS.md`).
- **K4.** The hearth passage is not a threshold branch. A branch starts a new session in another ceremony and does not come back. A passage comes back to the same session.
- **K5.** The agent at the root never starts a passage by itself. It proposes, and the person decides.

## Entities and relations

Drawn in `ceremony-threshold.erdf.json`. This scenario adds `AgentAtTheRoot`, `InstructionLayer`, `Signal`, `UsePreference` and `HearthPassage` to the records of `01-birth-and-threshold.spec.md`.

## Not settled by the mail

- Which session holds what is said in the hearth: a new one for each passage, or one that continues. Read here as a session born in the hearth, without saying which (Q12 in `STATUS.md`).
- "De façon transparente". Read here as: the person relaunches nothing, and the ceremony sees that the person is at the hearth, never what is said (Q13).
- The same scenario in a "create" ceremony (Q14).
