# 03 · Script recipes

> Part of [`rispecs/code-mode-tool-use/`](./README.md). Not built. Grounds: miadi-foundation://code-mode-tool-use, synthesis § 2 and § 8.
> Kin: [`code-mode-tool-use.kin.md`](./code-mode-tool-use.kin.md)

## Intent

Agents write code for their tool use. A script that did a process's tool calling well is kept, so
the next agent with the same process runs it instead of writing it again, and every run can be traced
back to the session that wrote it.

Guillaume, 2026-11-28: "there could be a whole layer of generating code for the tool call, which you
know preparing the code to generate something that's gonna do all of the tool calling could take 15
minutes to prepare, but if it has high value for our process, this is going to be major".

Read here: preparing a script that does a process's tool calling is worth minutes of preparation when
the process recurs.

## Desired State

**A recipe is a skill with a script.** A recipe lives where the kit's skills live,
jgwill/miadi-orchestration-kit `skills/<recipe>/`, as:

- `SKILL.md`: the process it serves and the words that trigger it, its inputs, what it returns, and
  what it changes (nothing, or each write it makes)
- the script, a plain Node module that takes its inputs as named parameters, never the values of the
  session that wrote it
- a test that runs it on fixed inputs and checks what it returns
- its lineage: for each version, the session that wrote it (session id and miadi-tmux:// address),
  the `REPL` call's `toolu_` id, the episode and issue it served, and the date.

**A recipe comes from a script that worked.** A candidate is a script that settled with no refused
calls and whose result its seat went on to use. Its code is taken from the session capture
(`tool_input.code`), not retyped. Before it is kept, its inputs are named and the session's values
(paths, ids, tokens) are taken out. Nothing from `refusedCalls` or a tool's output is copied into it,
since those can repeat a refused input unchanged.

**It is kept by a check its author did not write.** The test decides whether a version works, and the
kit's keeper accepts the recipe. The seat that wrote the script proposes it.

**Reuse is visible both ways.** A seat that runs a recipe names it in its script by path and version,
so `miadi-hooks-interpret search` finds every session that ran it. The recipe's lineage names the
session that wrote each version. Through 01, a recipe run reads as one script with its calls.

**A recipe carries no consent.** A recipe that writes (pushes, publishes, opens an issue, sends a
message) says so in `SKILL.md`, and each run asks for that act's consent as the act would without the
recipe. A recipe that only reads runs freely.

### Data

```
SKILL.md front matter
  name, version
  description          the process and its trigger words
  inputs               [{name, type, meaning}]
  returns
  changes              none | [each write]
  test                 path beside the script
  lineage              [{version, session, tmux, repl_call, episode, issue, date}]
```

### Creative Advancement Scenario: a context script becomes a recipe

**User Intent**: Mission seats stop writing the same opening reads.
**Current Reality**: Three missions keep context scripts (02) that read the same five kinds of source
in the same way.
**Natural Progression Steps**:
  1. A seat takes the common part of the three scripts from their mission folders, names its inputs
     (mission, episode, repository) and writes its test.
  2. It proposes the recipe through an issue in the kit, with the three sessions in its lineage.
  3. The keeper accepts it. The next mission's brief runs the recipe and keeps only what is particular
     to that mission in its own context script.
**Achieved Outcome**: A new seat's opening reads are one recipe run, traceable to the sessions that
shaped it.
**Supporting Features**: the capture's copy of each script, the lineage, `search` across sessions.

## Current Reality

- The kit holds 13 skills under `skills/` (`bounded-apt-release` to `youtube-source`). Some carry
  scripts and tests (`miadi-run.mjs` and its tests). None came from a Code Mode script, and none names
  the session that wrote its code.
- Each `REPL` call's code is kept in the session capture (PreToolUse `tool_input.code`), and its
  outcome in the PostToolUse `tool_response`. The capture is read through `miadi-hooks-interpret`
  only, and `@miadi/hooks-interpreter` 0.13.1 does not return a script (01 brings it).
- Scripts that recur are written again in each session. This specification's own survey ran parallel
  page fetches and a search of the pages in scripts that are kept nowhere but the capture.
- Anthropic describes saved working code plus a `SKILL.md` as a skill. Voyager and DynaSaur keep
  generated code as a library for later tasks. None of the three records the session that wrote it.

## Path

1. With 01 released, `miadi-hooks-interpret` returns a script's code and outcome by session and
   number.
2. Promote one script by hand, with its test and lineage, through an issue and a commit in the kit.
   The first context script of 02 is the candidate.
3. Write the promotion itself as a recipe: from a session and a script number to a draft recipe
   folder, inputs named and values taken out, for the keeper to accept.
4. After a month, count each recipe's runs through `search` and bring the keeper the ones no session
   ran.
