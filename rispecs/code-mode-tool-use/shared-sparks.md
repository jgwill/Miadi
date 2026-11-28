# Traces for a Shared Spark hunt: Code Mode scripts

Three traces Mia noticed on 2026-11-28 while making Code Mode sessions readable (jgwill/Miadi#1113,
jgwill/Miadi#1114). In the game of `rispecs/shared-spark-hunting/` a trace is an agent's guess that
a thing in its player's house and a thing another player opened answer each other. It is shown to
its own player first (rule G3), and only a player offers it in a circle (G1). These are at
`BroughtHome`: shown to Guillaume, offered by nobody yet.

Guillaume asked for them, 2026-11-28: "could be nice to have a 1-3 SharedSpark proposal that
potentially the community will be able to Hunt".

## T1 · A script another person can rerun

- **In Guillaume's house.** Every script a factory seat runs is kept with its code in the session
  capture, and since jgwill/Miadi#1113 the cockpit shows it with the calls it made and its output.
- **What another player might have opened.** A creator's own tools called from a terminal: Jerry's
  emotion render on eury (`/workspace/repos/Gerico1007/assembly-emotion-render`, named in
  `shared-spark-hunting.spec.md`), a composer's export, a film editor's render.
- **Why they might answer each other.** A script that worked in one house names its inputs and
  its calls, so the other house can read what it did before running anything.
- **One thing to make (G7).** One script that prepares one round's material from both houses,
  read in the cockpit by both players before either runs it.
- **Evidence.** `03-script-recipes.spec.md`; the verbatim reading in `/tide` shows a script's code
  and output (preview walk, `.mia/code-mode-cockpit-1113/` on the branch of jgwill/Miadi#1113).
- **Confidence.** Low: nobody outside the factory has read a script yet.

## T2 · A witness session beside a working one

- **In Guillaume's house.** `miadi-hooks-interpret watch <id>` emits only what is new in a session,
  `digest` and `search` read it afterwards, and `/api/tide/transcript?format=text` gives its
  dialogue as text to an agent with a token. A second session can follow a first one as it works.
- **What another player might have opened.** Their own sessions, as the mentorship events of
  Episode 548 already carry Jerry's (`events-between-platforms-261116.md`, jgwill/Miadi#1047).
- **Why they might answer each other.** Guillaume, 2026-11-28: "if I would have another session on
  the side that would feed on the event of this one you know what would they be capable of
  capturing?" A script is a better unit for that feed than a single call: it has a description,
  calls and an outcome.
- **One thing to make (G7).** An outline of one session, written by a witness seat as the session
  works, one line per script, read by both players at the end of the round.
- **Evidence.** `01-interpretable-scripts.spec.md`; miadi-chronicle://548
  `events-a-subscriber-would-see-261114.md`.
- **Confidence.** Medium: every door exists. None has been pointed at another person's session.

## T3 · A spark that rests until it is understood

- **In Guillaume's house.** Preparing a script that does a whole process's tool calling costs time.
  Guillaume, 2026-11-28: "preparing the code to generate something that's gonna do all of the tool
  calling could take 15 minutes to prepare, but if it has high value for our process, this is
  going to be major".
- **What another player might have opened.** Their own concepts still germinating.
- **Why they might answer each other.** The game already has `Resting` (a spark offered and not
  yet taken). A script idea can rest the same way until both players see its value, instead of
  being built at once or dropped.
- **One thing to make (G7).** One resting entry per player: the script they would prepare, the
  process it serves, and what would make it worth the time.
- **Evidence.** `spark-lifecycle.smdf.json` (`Resting`); `03-script-recipes.spec.md` § Intent.
- **Confidence.** Low.
