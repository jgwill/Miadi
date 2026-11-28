# Code Mode tool use

Desired outcome, in a sentence: a factory seat that acts through scripts is read as the scripts it
ran, makes its context in one script kept beside its mission, and keeps the scripts that worked as
recipes other agents rerun, each naming the session that wrote it.

## Files, in reading order

| File | Phase | What it holds |
|---|---|---|
| `code-mode-tool-use.kin.md` | 2 I | Relatives, and what each relationship asks of us |
| `01-interpretable-scripts.spec.md` | 3 S | A script read as one unit with the calls it made, in the session capture, `miadi-hooks-interpret` and the `/tide` cockpit |
| `02-context-scripts.spec.md` | 3 S | A seat's context made in one script, kept beside the mission, rerun by the next seat |
| `03-script-recipes.spec.md` | 3 S | A script that worked kept as a recipe where the kit's skills live, with its lineage |
| `shared-sparks.md` | — | Three traces for a Shared Spark hunt (`rispecs/shared-spark-hunting/`), shown to Guillaume, offered by nobody yet |

The parts compose in order. A context script (02) and a recipe run (03) are seen as one script with
its calls once 01 holds. A context script that recurs across missions is the first candidate recipe
(03).

## Status

Specified 2026-11-28 under jgwill/Miadi#1114. 01 is implemented under jgwill/Miadi#1113. 02 and 03
are not built. Not drawn: RISE 2.3.0 asks for drawings beside a new specification, and none exist yet.

## What the next sessions take up

Guillaume, 2026-11-28, during the session that wrote this topic, asked what a person or a second
session witnessing a session could learn from it, and said the whole of it cannot be finished in
one session. His questions, and the door each has today:

| Question | Door today | Not there yet |
|---|---|---|
| What would a session beside this one, fed by its events, capture? | `miadi-hooks-interpret watch <id>` (only what is new), `digest`, `search`; since 0.14.0 each call names its script | A witness seat that runs `watch` and writes as it reads |
| How do the scripts become available to someone who wants to know more? | `/api/tide/transcript?pane=<n>&verbatim=1` and its `format=text` door: each script's code, calls and output | A door by session id rather than by pane, for a session that has ended |
| An outline of a session as it progresses, or one asked for by intention | `digest` (bounded: prompts, last reply, commits, pushes, files, Code Mode counts) | One line per script, kept as the session works |
| A reviewer session that reads a whole session's events afterwards: related episodes, production contexts, what to contribute | `search` across sessions, `digest`, the session's inventory record | A review of a session as an artefact a circle can hold |
| What goes to a talking circle about the work, by itself | Nothing automatic | Proposal: at a session's end its mission, issues, commits and the traces it noticed go to the circle of the episode it is bound to, as a turn in the session's own name |
| Five to ten active sessions, twenty to thirty in a person's space, others on other hosts | The binding line names host, team and episode; Episode 548 names the events a subscriber would see | Scripts and their outcomes named in Episode 548's event list (`script.dispatched`, `script.settled` are proposed names) |

## Where R/I lives

The survey is miadi-foundation://code-mode-tool-use (`foundations/code-mode-tool-use/`). The
reverse-engineering of a Code Mode session's records is in jgwill/Miadi#1113 and in the scout notes
of 2026-11-24 kept in miadi-chronicle://257.
