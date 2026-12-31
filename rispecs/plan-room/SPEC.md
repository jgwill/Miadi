# Plan room: a plan, Miette's reading of it, and the person's answer

> System: [`plan-room.sysdf.json`](./plan-room.sysdf.json) · Capability: `miadi-capability://jgwill/Miadi/package/@miadi/plan-insight`, and `miadi-capability://jgwill/Miadi/package/@miadi/plan-ui` once the package exists
> Drawings: data [`plan-room.erdf.json`](./plan-room.erdf.json) · machine [`plan-version-lifecycle.smdf.json`](./plan-version-lifecycle.smdf.json) · scenario [`a-person-answers-a-plan.sqdf.json`](./a-person-answers-a-plan.sqdf.json)
> Parts: [`03`](./03-packages.spec.md) packages · [`04`](./04-records-and-plugin.spec.md) records and plugin · [`05`](./05-export.md) order of the work
> Kin: [`plan-room.kin.md`](./plan-room.kin.md) · Status: [`STATUS.md`](./STATUS.md) · Issues: jgwill/Miadi#1512, jgwill/miadi-orchestration-kit#417
> RISE 2.5.1. `F…` points into [`01-reverse-engineer.md`](./01-reverse-engineer.md).

## Desired outcome

A person reads what an agent proposes beside Miette's reading, decides each change she asks for, talks with her, and answers the agent, on a page. Another app of the factory shows the same parts by installing them.

## The rules every part keeps

| | rule |
|---|---|
| **K1** | **The Markdown she files is the reading.** The recommendation and the changes are read out of it by one function, `readReading`. Any structured copy names the digest of the Markdown it came from. |
| **K2** | **What is sent is what was shown.** The person reads the whole answer before the confirm. The host composes it again from the same choices and refuses when the two differ. |
| **K3** | **An answer belongs to one plan version, one reading and one open dialog.** When any of the three changed since the page showed them, nothing is sent and the page says so. |
| **K4** | **Undecided is not yes.** A change the person did not touch is named in the answer as undecided. |
| **K5** | **Enter is pressed once,** and only after the screen shows the words whole. A second Enter could answer the question that follows. |
| **K6** | **An approval says what it starts.** The choice that lets the agent work without asking carries its warning before the confirm. |
| **K7** | **Only a person answers.** No component, package or plugin sends an answer without a person's press. Miette never does. |
| **K8** | **A package holds no URL, no token and no app import.** The host passes a transport and a few renderers. |
| **K9** | **What a transport does not offer is not drawn.** An app with no way to answer shows the reading and no answer panel. |

## Which part lives where

| part | home | an app that installs it gets |
|---|---|---|
| reading, dialog and answer as plain functions, and the types | `@miadi/plan-insight/reading` | code for a browser and for Node |
| the seat's folder: list, read, record an answer | `@miadi/plan-insight/rooms` | Node only, on a host that holds the folder |
| pressing an answer in the dialog | `@miadi/plan-insight/answer` | Node only. The host gives it a screen, keys and typing |
| React components, styles, transport shape, HTTP transport | `@miadi/plan-ui` | the page's parts |
| `/plans`, `/plans/<id>`, `/api/plans`, sign-in and permissions, tide, the voice ledger, the wheel client | the Miadi app | nothing: these are Miadi's own |
| opening the seat, filing, waking Miette | the plugin `miette-plan-insight` | the files of part 04 |

## Who uses which parts

| app | shows | reaches the data by | answers |
|---|---|---|---|
| Miadi `/plans` | everything | its own `/api/plans` | yes |
| the mission room (the plan of Episode 595, miadi-chronicle://595) | the reading and its changes beside a mission, a link to `/plans/<id>` | the same doors | through the link, until its own page asks for more |
| Asterion | the reading and its changes, read-only | the wheel's `GET /api/plan-perspectives`, whose record holds the Markdown that `readReading` reads | no (H3). It links to Miadi's page |

## Scenarios

**Creative Advancement Scenario**: a person answers from a phone

**User Intent**: the plan changes the way they want, and they did not open a terminal.
**Current Reality**: a plan waits in a dialog and Miette filed five changes.
**Natural Progression Steps**:
  1. The list puts the plan first because its dialog is open.
  2. The person hears or reads why she says revise, takes V1 to V3, leaves out V4 with a note, and asks her about V5.
  3. She answers in the same place, and the person takes V5.
  4. "Ask for these changes" unfolds the exact text, where it goes, and that the agent builds nothing yet. They press Send.
  5. The page says the agent has the changes. Miette is woken with what was taken and left out.
  6. The next version arrives on the page, with a reading that says which taken changes it holds and does not ask for V4 again.
**Achieved Outcome**: a revised plan that carries the person's decisions.
**Supporting Features**: `ChangeList`, `TalkPanel`, `AnswerPanel`, the answer line, the listener.

**Creative Advancement Scenario**: a second app shows a reading

**User Intent**: a person working in Asterion sees what Miette made of the plan behind a chart.
**Current Reality**: Asterion holds none of the host's files and no Miadi token.
**Natural Progression Steps**:
  1. Its server reads the record of the episode from the wheel.
  2. `readReading` gives the recommendation and the changes.
  3. `ReadingCard` and `ChangeList` draw them with Asterion's colours. With no `answer` in the transport there are no toggles, and a link leads to Miadi's page.
**Achieved Outcome**: the same reading, with no component copied.
**Supporting Features**: `@miadi/plan-insight/reading`, K9.

## Held decisions

| | question | proposed | who holds it |
|---|---|---|---|
| **H1** | One answers file for this loop and for the one of jgwill/binscripts#153 | the line of part 04, written so that both can use it. This work changes nothing in binscripts | Guillaume and the author of that issue |
| **H2** | Whether the wheel's record gains the recommendation, the changes and the answers as fields | not in this work. It starts by an issue in jgwill/medicine-wheel | jgwill/medicine-wheel |
| **H3** | Answering from an app that is not Miadi | a link to Miadi's page. Asterion keeps no Miadi token (F14), so its server cannot act as the person | Guillaume |

None of the three holds back the work in part 05.
