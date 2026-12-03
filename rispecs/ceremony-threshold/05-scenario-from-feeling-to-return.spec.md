# Two scenarios: from the hearth to work, and from a feeling to the return

> Part of `SPEC.md`. Rules G1 to G10. Ava's deliverable L9. Statuses are read as `README.md` says. "Scenario" here means one flow told from end to end, not the participation scenario of `../scenario-participation/`.

Ava writes both as creative advancement scenarios: the desired result, the current reality, then the natural progression. L9 tells them with Guillaume, Mia and Ava. These files write the person, the working companion and the agent at the root, and keep her names for the sessions and the ceremony: S1, S2, S3 and C-build.

## Current reality, common to both

- Of 210 sessions started new since 2026-11-26, none names a ceremony. L9 says 720: that figure counted resumes and compactions, and it is corrected on jgwill/Miadi#1184.
- A session is launched with a team (`mct new <team> <session>`). A team names a type, not a ceremony.
- The one way to make a session from another is the kit's fork, which copies the whole conversation.
- A mission launch starts a session from one written text (jgwill/miadi-orchestration-kit#84).
- RS4 of jgwill/Miadi#1124 computes the participation without recording it.
- No hearth exists yet (jgwill/Miadi#1166 is open).
- The event catalog holds no signal of a feeling (checked, E15 in `03-signals.spec.md`).

## Scenario A: from the hearth to "build", with an intention

**Desired result.** The person carries into the factory the architecture work begun at home. They carry only that work, and they enter with an intention.

| | what happens | status |
|---|---|---|
| A1 | The person works in the hearth, in session S1, born there. They lay out architecture. Something else is lived there too, and it is met there. Then the work goes on. | resolved |
| A2 | The idea comes to carry this into the factory later. Nothing happens: S1 stays in the hearth. | resolved |
| A3 | The person makes the gesture. On the surface they place the ceremony C-build, of type "build", and draw a line from S1. The intentions of C-build appear. | resolved |
| A4 | The intention comes from one of two sources. When the intentions of C-build are clear and the entry matches, the agent at the root proposes to make the relation and the person confirms with a word. Otherwise the person prays: gratitude, then the intention, and it is recorded. | resolved |
| A5 | The agent at the root reads S1 in the light of the intention, with the norms of the hearth and those of C-build, and writes the threshold brief. The substance of the architecture goes in. What was lived beside it does not. | proposed (Q3) |
| A6 | The person reads or hears the brief, corrects it and approves it. | proposed (Q3) |
| A7 | A new session, S2, is launched from the intention and the brief, as a mission launch and never by a fork. It receives its participation in C-build (born here, parent S1, description, encounter instruction), and the fact `threshold.crossed` is written. | resolved |
| A8 | The working companion meets S2 with its encounter instruction. When other people are seated in C-build, their agents receive the intention, and theirs is laid beside it. | resolved |
| A9 | S1 stays in the hearth, whole, with what was lived there. It can later join a "going within" ceremony by the same threshold. | resolved |

## Scenario B: a feeling rises in "build"

**Desired result.** The person works with the working companion. A feeling rises. They are accompanied, then they come back to the work. The feeling enters the record of the factory only when the person chooses to say it there.

| | what happens | status |
|---|---|---|
| B1 | The person works with the companion in S2, in C-build. Their agent at the root is seated beside, as discreet witness. | resolved |
| B2 | A feeling rises. A signal rises: the word, which the agent at the root hears. The tone, captured by Songbird when the person turned it on. Or the person's own decision. | resolved |
| B3 | The event `ceremony.signal.raised` is created. It carries references only, goes through a local adapter with S2 as its correlation, and reaches the agent at the root only. | proposed |
| B4 | The agent at the root reads the person's preference and checks the offer against the present. Then it offers discreetly, or it stays silent. | resolved |
| B5 | **Stay.** The person talks about it in S2, and the companion is witness. What is said is part of S2, because the person chose to say it there. The work resumes. | resolved |
| B6 | **Detour.** The event `hearth.detour.opened` is created. A session S3 is born in the hearth (born here, parent S2) from a short threshold brief that situates the moment of work. The person goes toward fewer witnesses, so nothing of the factory leaks there. The agent at the root accompanies differentiation. S2 waits, whole. The companion sees a pause, not its reason. | resolved. The birth of S3 from a short brief is proposed |
| B7 | **The return.** The person says they come back, and the threshold is crossed toward C-build. The agent at the root asks whether anything has to come back. Most often nothing does. When something does, it is a text the person approves, by contextual integrity. The event `hearth.detour.closed` is created. S2 resumes exactly where it was. | resolved |
| B8 | S3 stays in the hearth. | resolved |

The sequence of B1 to B8 is drawn in `hearth-detour.sqdf.json`: 6 participants, 13 messages on the detour path, and three fragments for the silence of B4, the stay of B5 and a text that returns in B7.

## What holds through both

K stands for kept.

- **K1.** A detour never ends the work session. It waits, whole, and resumes exactly where it was.
- **K2, given.** What is said in the hearth stays in the hearth (G10). No event of the detour holds words.
- **K3, resolved.** By default nothing returns from the hearth. What returns is a text the person approves at the threshold.
- **K4.** A hearth detour starts its hearth session the way a threshold branch does: a new session, born from one written text. It differs from a branch in one thing: the person comes back to the session they left. The first version of this file said a passage to the hearth held no branch. L9 corrects that.
- **K5.** The agent at the root never starts a detour by itself. It offers, and the person decides.
- **K6, Mia.** A detour has no record of its own in the drawing. It is read from its two events and from the birth participation of S3, whose parent is S2.

## Entities and relations

Drawn in `ceremony-threshold.erdf.json` from the diagram of L9: 19 entities, 31 relations, valid by `validate_erd`. The drawing names them in English, on the names of the Episode 583 drawing.

| L9 | the drawing | exists today |
|---|---|---|
| PERSONNE, COMPTE | `Person`, `Account` | yes |
| CERCLE_PERSONNEL | `TalkingCircle`, anchored to a person | the circle yes, the person's own circle no (jgwill/Miadi#1166) |
| CEREMONIE, with the hearth as first ceremony | `Ceremony`, `is_hearth` | the ceremony yes, the hearth no |
| TYPE_DE_CEREMONIE, FICHIER_DE_TYPE | `CeremonyType`, `CeremonyTypeFile` | no |
| INTENTION_DE_CEREMONIE | `CeremonyIntention` | no |
| SIEGE | `Seat` | yes, for a person in a circle |
| SESSION, PARTICIPATION | `Session`, `Participation` | the session yes, the participation no |
| INTENTION_DEPOSEE, TEXTE_DE_PASSAGE | `LaidIntention`, `ThresholdBrief` | no |
| AGENT_RACINE, AME, FOYER_CAPACITE | `AgentAtTheRoot`, `Soul`, `HearthCapability` | no |
| PREFERENCE | `UsagePreference` | no |
| SIGNAL, EVENEMENT | `Signal`, `Event` | the envelope yes, these events no |
| not in L9 | `ThresholdCrossing` | no. It records who proposed and who decided at each threshold (T7) |

Three choices of the drawing, each in one sentence:

- L9 draws the seat on the ceremony, and L7 defines it as a place in a circle: it is drawn on the circle, which holds the ceremony.
- The parent of a branch is on its birth participation, as L4 resolves it, and the session carries no second copy of it.
- L9 draws three boxes for layers 1 to 3, and the drawing keeps the three.

## Not settled by L9

- The intention at the threshold toward the hearth. T8 says there is always one, and B6 names none. Read here as: the hearth's own standing intention serves, and nothing is asked of a person in the middle of a feeling (Q21 in `STATUS.md`).
- Where the events of B3, B6 and B7 are written so that the agent at the root alone reads them (Q20).
