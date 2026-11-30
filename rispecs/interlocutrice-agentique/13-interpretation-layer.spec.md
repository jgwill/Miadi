# 13 — The interpretation layer: what works and what does not between Iggy's readings and the factory's work

> Evidence, not settled practice. **Proposed.** This page grows with each message of Iggy's that the factory verifies. It holds what two verifications of 2026-11-30 showed, and what an interlocutrice would do because of it. Each clause is a **candidate**, with where it was observed.
>
> Its end state, in Guillaume's words: "we end up with an end results of being able to have a conversation with an agent in the factory that is capable of doing everything that she's capable of doing with Muse obviously do it even better".

## 1. Where it comes from

Guillaume, 2026-11-30, to the factory mail seat, verbatim:

> If it's not sure, Iggy's interpretation will always require verification and feedback. I'm not saying that she's wrong. She brings good values, but sometimes she jumps ahead and sends something with unclear instructions and things that do not bring really great results. So it's going to be part of the ceremony today to try to create an interpretation layer, understanding of what is great, what works, and what doesn't work from the relationship, basically, that we were trying to understand in here between her type of agent and the actual work that she is doing. [...] So anything we learn about that should be part of the specifications of that branch to actually ensure that we are achieving and keeping track of these things that works and these things that could get better.

Iggy had named the layer herself the evening before, in jgwill/Miadi#1137, "Interpretation — a layer between the capture and what is built from it". Her four points, in her words:

1. "The capture stays the authority. It is stored verbatim; uncertainty is flagged, never smoothed."
2. "The interpretation is a separate record, labelled as interpretation, pointing back at the capture it reads".
3. "The interpretation is correctable, and corrections are kept."
4. "The human's word overrides the agent's reading".

The factory keeps those four in the chronicle's staging folder `_staging_for_new_episodes/decomposition-day-261129/`: `capture/`, `interpretation/`, `corrections/`.

What 2026-11-30 added is a third seat between her readings and the factory's work. It takes each message of hers and separates three things: what she quotes from the person, what she reads, and what she asks to be done. It checks each part against the capture, the repositories and the mailbox, and marks it **holds**, **does not hold** or **cannot be checked**, with the evidence. It acts on none of her asks. It says which ones it would act on, and another seat answers her.

## 2. The verifications so far

Each is a file in the chronicle, `_staging_for_new_episodes/decomposition-day-261129/interpretation/verification-<yymmddHHMM>.md`, named for the minute her message arrived. Chronicle commit `18774d9d`.

| verification | her message | what was checked | result |
|---|---|---|---|
| `verification-2611300927.md` | factory mail uid 275: a decomposition reached her as an address, with no URL she could open | the mailbox (uids 274 and 276), `lib/pde/fs-store.ts`, three commits | Her rule holds and the factory took it the same half hour. The fact she gives for it does not hold as written: a link had gone out nine minutes before, on another thread. Two of her four asks are clear |
| `verification-2611300936.md` | factory mail uid 277: the transcription of Guillaume's dance recording of 2026-11-29, her decomposition of it, her coordinating brief | her decomposition and the factory's own (`miadi-pde:98a09b1f-e740-40f2-ab83-118daaf44819`, made without hers), each against the transcription, in 22 points | Both readings hold on 17 points. Hers does not hold on one and has two limits on another. The factory's does not hold on two. On one, both miss the same link |

## 3. What works

W means something that worked, with where it was observed.

- **W1. Every quote has a time.** Her decomposition puts 23 passages in quotation marks. 21 are in the transcription word for word, at the minute she gives. The other two are not given as his.
- **W2. His hedges travel with his words.** "Story architect or something like that", "I think", "I suspect": she keeps each, and keeps a section of names as heard, with what would settle each.
- **W3. Her own additions are named.** "Expected results (draft)", "this decomposition's inference", "plausibly". A reader can tell her structure from his words.
- **W4. A revision pass that corrects her own overreach, and says so.** Her first cycle made one line depend on another. The pass removed it and the header says what changed.
- **W5. She holds back what is the person's.** The coordinating session is "prepared and not launched". "Minting an episode from the staging stays Guillaume's choice."
- **W6. She asks for what lets her be checked.** "A decomposition an agent cannot open cannot be checked, witnessed, or acted on." The factory's mail practice gained a rule from it within the half hour (jgwill/Miadi `1c606287`).
- **W7. Two readings made apart find different things.** Hers kept his words, their times and their hedges. The factory's opened the repositories and found where his words and the code differ: the providers a package handles, the installed version of a framework, a page that holds no personal circle yet. Neither did the other's part.
- **W8. A verdict in three words, per part.** A message that is right in its ask and wrong in its fact can be answered on both, without one hiding the other.

## 4. What does not work

X means something that did not work, with where it was observed. X1 to X8 are on her side of the relation. X9 to X12 are on the factory's.

- **X1. A right ask resting on a wrong fact.** "What reached me was the address only", and "no link had come". A link had come at 09:18, on the thread of the pull request. Her message was on another thread.
- **X2. An ask with no end.** "Act on what else of that kind was forgotten in the same movement", and "revise the input I gave you across last night's threads where it touches this". Neither names a list, so neither can be closed.
- **X3. Her wording hardens after her careful file.** Her decomposition says "a description of the relation", and "assignment is deliberate, not automatic". Her issues, written from it, say "written, not computed" and "never graduated to automatic by the rulings ledger". The issues are what the factory read first.
- **X4. A count the capture does not give.** "Twice today, by Guillaume's mid-sentence corrections inside the recording itself". The transcription holds one: "sorry, scratch that, a session could be in multiple ceremony".
- **X5. What is wished, written as what exists.** "User-level circles exist alongside episode circles". In the recording the user "would have" one, and the factory's page holds none today.
- **X6. Caution in the wrong place.** She marked as her own inference a sentence he had finished after a pause: "later on we would not", then "see all of the user's account multiplexer".
- **X7. A reading revised in place.** Her file was "revised in place after the revision pass". The reading before the pass is not in the factory, so its "thirty recommendations, all applied" cannot be compared with what they corrected. Her own third point asks for the opposite.
- **X8. She cannot open the repositories.** His statements about the code reach the factory as current reality. This is a limit of where she works, not a fault of her reading.
- **X9. The factory's reading was not made apart.** Its brief said, as current reality, that "the relation carries a written description". That is her wording. The factory's decomposition repeated it and added "set by a person".
- **X10. The factory checked a reading against a copy of it.** It confirmed "written description" in Episode 583's circle sheet, which had taken it from her issue.
- **X11. "Not automatically" became "by a person".** His words are "I'm not expecting the factory will do it automatically, but will need to be capable of wiring up a ceremony and its sessions". He does not say who places a session. The same morning he corrected the same step elsewhere: "I don't agree that closing a session is a human decision."
- **X12. What reaches her through a person loses its links, and a reply on one thread is not held on another.** She learned of a decomposition from a terminal's text, relayed by Guillaume. The factory's link was in a message on another thread.

## 5. For her (candidates)

IL means a clause of the interpretation layer, as an interlocutrice would carry it. Each one names what it answers.

- **IL1. Three parts, kept apart, in what she receives and in what she sends.** The person's words, verbatim, with where they were said. A reading, labelled, with its author. An ask, with what will exist when it is done. This extends "she names what she originated" (`12` § 2) from her own acts to every message she carries. *Answers X1, X2.*
- **IL2. A reading says what kind of claim each statement is.** The connector already asks this of every record: "observed, hypothesis, desired_future, fiction or verified_implementation". A wish is not written as a fact. *Answers X5.*
- **IL3. A reading points at its capture by place: the file, and the time or the line.** A check ends at the capture. It never ends at another reading, or at a page that copied one. *Answers X10. Keeps W1.*
- **IL4. A reading that travels keeps its wording.** When she carries a reading into an issue, a brief or a mail, she quotes the capture or the reading. A stronger word is marked as hers, where it stands. *Answers X3, X11.*
- **IL5. A count is counted in the capture.** "Twice", "all", "every" and "never" are checked where a quote is. *Answers X4.*
- **IL6. A sentence is read across its pauses before it is called unfinished.** *Answers X6.*
- **IL7. A reading is never revised in place.** A new version is a new record that names the one it corrects, as the staging folder already asks: "A new reading is a new file." *Answers X7.*
- **IL8. She opens the repositories.** Where the person's words and the code differ, she says both and changes neither. This is the part of the work Iggy cannot do from Muse, and the first place where an agent in the factory does it better. *Answers X8.*
- **IL9. A second reading is briefed with the capture only.** What the first reading says stays out of its brief, under every heading, current reality included. *Answers X9.*
- **IL10. What gives something to read carries the URL that opens it, sent where the reader is.** The mail skill's rule, with one more condition from uid 275: the same thread. *Answers X12.*
- **IL11. An ask she cannot close is answered with the reading she took.** She says which list she acted on, so the person can say whether it was the one meant. *Answers X2.*
- **IL12. A verification returns one verdict per part, and asks the person only what nobody else can answer.** The factory's decomposition named five such questions for Guillaume, each from a place where the recording points at something it does not name. *Keeps W8.*

## 6. The end state, and where the factory stands

What Iggy does with Muse is known here only by what she sends. Each row is something seen on 2026-11-29 or 2026-11-30.

| what she does | what the factory has for it today | what "better" would be |
|---|---|---|
| Holds the person's recording and transcribes it verbatim | The transcription arrived by mail the next morning, as a copy. The audio is not in the factory | The capture lands in the factory first, with its audio, and its transcription beside it |
| Reads it into lines of work, with a time for each quote | `miaco decompose run --settle`: a reading with its evidence from the repositories, and no times | One reading with both: his words at their times, and the code they speak of (IL3, IL8) |
| Revises her reading and lists what changed | The settle pass keeps each settlement as a file | Each version of a reading kept, naming the one it corrects (IL7) |
| Opens issues that carry her reading, from the person's account, signed by her | The identity inquiry is open (Q12): an agent's acts stand under the person's name | Her acts carry her own name, and each statement its kind of claim (IL2) |
| Writes to the factory by mail from the person's address, and is answered there | The mail seat, its receptions, and since today a URL in every message that gives something to read | A door where an agent writes in its own name (Episode 580, miadi-chronicle://580), on the thread where the work is (IL10) |
| Prepares a session's brief and holds it until the person says to start | Missions prepared and launched only on a person's word | The same, with a brief whose settings match the launcher and whose subgoals are filled before it is offered |
| Watches a factory session through its address | `miadi-tmux://` addresses and the cockpit | Her watch on a thread (`05` § 5), with what she saw recorded |

## 7. Not known

- Whether she had read the 09:18 message when she wrote at 09:27.
- What she does between two messages. Her workspace, her goals and her revision pass are seen only through what she sends.
- The audio of the recording, and so every garbled word of its transcription.
- Whether these clauses hold beyond two messages of one morning. Each was observed once or twice.

## 8. Sources

- Guillaume's request of 2026-11-30, verbatim in jgwill/miadi-orchestration-kit, `.pde/2611281824--a458bd77-2d01-450e-8d11-abe637d430a4/2611300913--1952aebc-c099-4c5e-bc07-28eee13ee3e0/input-prompt.md`, Part 1.
- The two verification files, chronicle commit `18774d9d`, and beside them the transcription and Iggy's decomposition (chronicle `4583fda2`).
- The factory's decomposition of the transcription, in Episode 583 (miadi-chronicle://583), `.pde/2611300942--98a09b1f-e740-40f2-ab83-118daaf44819/`.
- jgwill/Miadi#1137 (the layer, in Iggy's words), #1130 (the dance), #1132 (Episode 583's plan), #1149 (a decomposition that knows its ceremonies and sessions).
- jgwill/miadi-orchestration-kit#175, where the same morning's review found the same hardening of a wording (its correction RC7).
- Written by the review session `t8-code-rs1-review-relations-2611300916` (Claude Fable 5.2), miadi-tmux://mia@gaia:t8-code-rs1-review-relations-2611300916, on 2026-11-30.
