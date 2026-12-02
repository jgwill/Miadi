# Proposals: how a definition reaches this specification

> Where a definition of the interlocutrice arrives before it is part of the specification: from a screenwalk recorded in the factory, a talking circle, a mail, or a seat's reading. Opened 2026-12-02 for the screenwalks Guillaume records that day on how she works (her workflow), what she handles (her entities and their relations) and how a person interacts with her (the experience).

A proposal is not adopted. It becomes part of the specification when the person rules on it and the keeper folds it into the parts and the drawings. Nothing here changes `SPEC.md`, the numbered parts or the drawings by being written.

## The four rules a proposal keeps

They are Iggy's, from jgwill/Miadi#1137, as `13-interpretation-layer.spec.md` § 1 quotes them. They apply here because every proposal is a reading of a capture.

1. "The capture stays the authority. It is stored verbatim; uncertainty is flagged, never smoothed."
2. "The interpretation is a separate record, labelled as interpretation, pointing back at the capture it reads".
3. "The interpretation is correctable, and corrections are kept."
4. "The human's word overrides the agent's reading".

## One file per definition

`proposals/<yymmddHHMM>-<what-it-defines>.proposal.md`. The stamp is the screenwalk's own (`screenwalk-<yymmddHHMM>`), or the minute the mail, turn or take arrived. One screenwalk that defines three things gives three files.

```markdown
# <what it defines, in a line>

- **Source.** `miadi-screenwalk:<id>`, its registration page, and the episode that holds it (`miadi-chronicle://<n>`). Or the mail uid, the circle turn, the take.
- **Who speaks in it.** By name, person or agent.
- **Defines.** `workflow` (how she works: a sequence, a state change), `entities` (what she handles and how the records relate), `interaction` (what a person sees and does with her), or `other`.
- **Would change.** The parts (`04`, `05`, …) and the drawings (`her_records.erdf.json`, `watch_lifecycle.smdf.json`, a new sequence) it touches.
- **State.** `proposed`, `ruled`, `folded` (with the commit), or `set_aside` (with who set it aside and why).

## 1. Capture
Verbatim excerpts with their times (`03:12–03:58`). Read from the stored transcript once it exists, never from memory. An inaudible or unsure word is marked `[unsure: …]`, never filled in.

## 2. Interpretation
Labelled as the reading of the agent who wrote it, with its session and seat. One line per element: what it proposes, which excerpt it reads, what it would change and where. A drawing change is written as the element added, renamed or removed (entity, attribute, relation, state, event, message).

## 3. Corrections
Each correction kept with its date and who made it. Nothing above is rewritten to hide one.

## 4. Ruling
The person's words, verbatim, with where they said them: kept, changed (how), or set aside. This section overrides section 2.
```

## How a screenwalk's definitions get here

The screenwalk registry already carries this without a change to its code (jgwill/Miadi#1072):

1. The screenwalk is registered as every screenwalk is: names proposed, a person reviews them on `/screenwalks`.
2. Its registration gets one more purpose list: purpose `other`, label "Interlocutrice specification", one segment per definition it holds, each with its time range.
3. Each of those segments is routed with route kind `work` to the proposal file it becomes: `rise://jgwill/Miadi/rispecs/interlocutrice-agentique/proposals/<file>`.
4. The keeper writes the file from the stored transcript, keeping the four rules.

So the walk, its registration and the specification name each other, and the moment a definition was said can be found from either end.

## Who keeps this folder

The keeper is the seat `miadi-tmux://mia@gaia:t8-interlocutrice-agent-type-2611211524`, the seat that wrote the folder on 2026-11-21, at Guillaume's word of 2026-12-02 to centralise the continuity of this work. The keeper writes proposals from captures, folds ruled ones into the parts and the drawings, runs stateloom's check on the system after each drawing change, and commits under jgwill/Miadi#1090.

Any other seat may write a proposal here. A seat that changes a numbered part or a drawing directly names itself in its commit and in `STATUS.md`, so the keeper reads it before the next fold.
