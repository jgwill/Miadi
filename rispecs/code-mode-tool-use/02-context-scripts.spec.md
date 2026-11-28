# 02 · Context scripts

> Part of [`rispecs/code-mode-tool-use/`](./README.md). Not built. Grounds: miadi-foundation://code-mode-tool-use, synthesis § 3 and § 6.
> Kin: [`code-mode-tool-use.kin.md`](./code-mode-tool-use.kin.md)

## Intent

A seat that takes up a mission knows where the mission stands before its first act, from one script.
The next seat on the same mission starts from that script, so the sources are found once and the
reading of them grows with the mission.

## Desired State

**One script makes the context.** A seat's first script reads, in parallel and through existing doors
only:

- the mission: its record and brief (`miadi-run show <mission>`) and its pinned prompt
  (`miadi-run prompt <mission>`)
- its episode, `miadi-chronicle://<n>`, through the episode door
- the episode's nodes on the chronicle medicine wheel at `MIADI_CHRONICLE_MW_URL`
- the issues the mission names, and the open issues that reference them (`gh issue view`,
  `gh issue list --json`)
- the digest of the last session on this mission (`miadi-hooks-interpret digest <session>`)

It filters inside the script and returns one bounded object: for each source its address, what it
says that the mission needs, and when it was read. A source it could not read is named with the
reason, never left out.

**It only reads.** A context script writes nothing outside the seat's scratchpad. It opens no issue,
moves no state and sends nothing. After reading its result, the seat records it as research on the
mission's trace (`miadi-run observe <mission> --kind research`), as missions already do.

**It is kept beside the mission.** The script is saved in the mission's folder
(`$MIADI_RUN_HOME/<mission>/`, beside `mission.json` and `brief.md`), under the working name
`context.mjs`. Its header names the session that wrote it, the date and its inputs. The brief names it,
so the next seat runs it first. A seat that finds a source the script missed adds it to the script
and adds a line to its header.

**It runs without Code Mode.** The kept form is a plain Node module that uses shell commands and HTTP
doors only, never the REPL's globals, so a seat outside Code Mode or another provider's agent reruns
it with `node`. A Code Mode seat runs the same steps in one `REPL` call.

**It is read as one script.** Through 01, the cockpit and the digest show the context script as one
script with its calls, so a person sees what the seat read before it acted.

### Data

```
Context                    what the script returns
  mission                  <prompt-name>.v<N>
  read_at
  sources                  Source[]
  open                     questions the sources leave for the seat

Source
  address                  miadi-chronicle://<n>, owner/repo#<n>, session:<uuid>, the mission name
  kind                     mission | episode | wheel | issue | digest
  read_at
  said                     the part the mission needs, bounded
  error                    when it could not be read, and why

Header of context.mjs
  written_by               session id and miadi-tmux:// address
  date, mission, inputs
  changes                  one line per later seat that extended it
```

### Creative Advancement Scenario: the second seat

**User Intent**: A seat takes up a mission another seat started yesterday.
**Current Reality**: The mission folder holds `mission.json`, `brief.md` and the first seat's
`context.mjs`.
**Natural Progression Steps**:
  1. The brief names the context script, and the seat runs it as its first script.
  2. The script returns the mission's prompt, the episode, its wheel nodes, two open issues, and the
     first seat's digest with its last commit and what it left open.
  3. The seat records that reading on the mission's trace and begins where the digest left off.
**Achieved Outcome**: The seat's first act is the mission's next step, not a search for its sources.
**Supporting Features**: the kept script, the bounded return, the digest door.

## Current Reality

- A mission is `<prompt-name>.v<N>`. Its record is `$MIADI_RUN_HOME/<mission>/mission.json` (default
  `~/.miadi/missions/`) beside `brief.md`, which names the pinned prompt version and the `prompt`
  command (kit skill `miadi-run` 0.12.3). The folder holds no script, and it lives on the host that
  prepared the mission.
- A seat reads the brief, then the prompt, then finds its context over several turns, or several
  scripts in Code Mode. Those scripts are kept only in the session capture (`tool_input.code` of each
  `REPL` PreToolUse) and the transcript. The next seat on the mission writes its own.
- `miadi-hooks-interpret digest` answers in one call what an agent needs to judge a session.
- miadi-review://ff18f2b1-ee74-4e40-8746-c1cd37d22d3b holds a proposal of 2026-11-19, working name
  Context Compiler, marked as intended direction and not authorized: a Jev read gate selects sources,
  an evidence-gathering program runs the permitted calls in parallel, and a context manifest carries
  the result to up to three sessions. The read gate is an experiment recorded in miadi-chronicle://564.

## Path

1. Write the first context script by hand for one live mission, run it in a Code Mode seat, and
   compare the turns and tokens before the seat's first act with the mission's previous seat, read
   through `digest` once 01 is released.
2. Keep it in the mission's folder and name it in the brief that `miadi-run prepare` writes, through
   an issue in jgwill/miadi-orchestration-kit first.
3. A second seat reruns it and extends it, which shows whether the kept script carries the mission.
4. Bring Guillaume the question of whether the context script is a step of the Context Compiler
   proposal or stands alone, and the file name.
