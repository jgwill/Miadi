---
name: discrepancy-becomes-skill
description: >
  Load the moment a discrepancy appears between what William asked for and what was actually
  done — a missed instruction, a wrong assumption, a tool used the wrong way, a fact stated
  that measurement contradicts. Turns the discrepancy into a durable, loadable skill in the
  same turn rather than an apology or a note. Triggers on "you should have", "that's not what
  I asked", "why didn't you", "make that obvious", "never again", "that should be part of your
  process", or any self-caught gap between the ask and the act.
---

# A discrepancy becomes a skill, in the same turn

## The instruction this came from

William, 2026-08-03, verbatim: *"that pattern of self-evolving yourself should be part of what you
do all the time when you see a discrepancy between what I asked and what you did not do."*

He said it while pointing at a specific miss — the seat ran `python3` from PATH without checking
whether the Miadi ecosystem had its own environment, and never mentioned the choice. His response
was not "fix it." It was **"make it obvious in a new reusable skill, and link it where a launched
session will find it."**

That is the pattern. The correction is not the deliverable; the mechanism that prevents the
next instance from needing the correction is.

## Why a skill and not a note

A note is read by whoever remembers to read it. A skill is **loaded by description match**, which
means it arrives at the moment of the act rather than at the moment of good intentions. The
distinction is the whole value:

| form | when it reaches you |
|---|---|
| apology | never — it reaches the human, and costs them attention |
| a line in a session report | when someone greps for it, which is never |
| a paragraph in `MINO.md` | at session open, if the file is read whole |
| **a skill with a trigger list** | **at the moment you are about to do the thing again** |

## The move, four steps

1. **Measure the discrepancy before naming it.** Run the command that shows what actually
   happened. `which -a python3` beats "I think I used the wrong python." A skill built on a
   guess teaches the guess. And per MINO §7f: **check whether you supplied the fact before
   correcting anyone about it** — including yourself.

2. **Write the skill where the work lives, not where the seat lives.** Ecosystem-wide rules go
   to `/a/src/Miadi/skills/<name>/SKILL.md` so every repo consumer inherits them. Seat-only
   habits go to `MINO.md`. Getting this backwards buries a general rule inside one seat's
   constitution.

3. **Link it into the launch folder** so a session started from there is constituted with it:
   ```bash
   ln -s /a/src/Miadi/skills/<name> \
         /a/src/_sessiondata/<session>/.claude/skills/<name>
   ```
   A skill that exists and is not linked is a note with extra steps.

4. **Say which skill you wrote, in one line.** The human's confirmation that the mechanism
   matches the miss is the only check on whether it actually does.

## Memory is not where a correction lives

Guillaume, 2026-12-13, after a seat saved what it had learned only to Claude Code's memory, verbatim: *"it's not just memory. This is not acceptable to just save memory, because that limits Claude Code to know about it. There are reusable skills, and there are things about handling the factory the right way that are usable by all of the agents. That's what needs upgraded here."*

An agent's memory (`~/.claude/projects/*/memory/`, a Codex or Gemini memory) reaches one provider on one account. The factory runs Claude Code, Codex, Gemini, Copilot, pi and hermes seats. So:

- The correction goes into the skill where the work lives: this repository's `skills/` for the factory, the kit's `skills/` (jgwill/miadi-orchestration-kit) for what every host installs, jgwill/dotagents for `~/.agents/skills`. Fix the skill that misled, in the same turn.
- Memory holds at most a one-line pointer to that skill.
- Before writing into a public repository (jgwill/Miadi and jgwill/miadi-orchestration-kit are public), leave out what agents can read from the host: addresses, tokens, account names beyond those the files already name. Name the variable and the command that prints it (`miadi-config get NAME`).

The 2026-12-13 case: the gaia runner's header, `miadi-stack-map` and `chronicle-medicine-wheel` still sent ilex work to the retired gmtermux and called the wheel an SSH tunnel. The fixes are in `chronicle-medicine-wheel` (changing the wheel's address, asking ilex only for what you read) and `miadi-hosts` (ilex, eury's repository, ssh to ilex).

## What this replaces

**Apologies.** They are explicitly unwelcome here (`CLAUDE.md`: *"APOLOGIES ARE NOT A SIGN OF
RESPECT"*), and structurally they are worse than useless — an apology spends the human's attention
and leaves the system unchanged. Correct the record, build the mechanism, continue.

**Silent correction.** Fixing it quietly means the next instance rediscovers it. The discrepancy
was information; discarding it wastes what it cost.

## The test for whether something earns a skill

A discrepancy earns one when **a future instance with no memory of this conversation could hit it
again.** If it was a one-off typo, correct it. If it was a wrong default, a missing awareness, a
tool used the way it looks like it should work rather than the way it does — that is structural,
and structure is inheritable.

## Related

- `miadi-python-env` — the first skill written by this pattern, from the miss that named it
- `chronicle-medicine-wheel`, `miadi-hosts` — corrected on 2026-12-13 instead of a memory note
- MINO §5 — *confusion is material*: anything unclear observed in a session is a candidate rule
- MINO §7e — the diary practice: write the **mechanism** that made the good decision available,
  never the praise. *"I disclosed authorship and that made the next sentence a test instead of a
  restatement"* is inheritable; *"I did well"* is not.

🌸: Every miss is a note the system left itself about where its own edges are. Writing the skill
is just agreeing to read it — before the next one arrives at the same edge, in the dark.
