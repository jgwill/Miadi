# 01 · Interpretable scripts

> Part of [`rispecs/code-mode-tool-use/`](./README.md). Implementation: jgwill/Miadi#1113.
> Grounds: miadi-foundation://code-mode-tool-use, synthesis § 4 and § 5. Kin: [`code-mode-tool-use.kin.md`](./code-mode-tool-use.kin.md)

## Intent

A person watching a Code Mode seat in the `/tide` cockpit, and an agent reading a session through
`miadi-hooks-interpret`, see what the seat did as the scripts it ran: what each script was for, the
calls it made, whether it still runs, and what it returned.

## Desired State

**A script is one unit.** Every reading of a Code Mode session (the digest, a search hit, the
cockpit's dialogue and its verbatim reading) lists scripts, never loose calls. A script shows its
number `N`, its description, its state, its calls in order, its result, and its code on request.

**A script has a run.** In the session capture its run goes from its `REPL` PreToolUse to its
PostToolUse. In the transcript it goes from its receipt `(dispatched #N)` to its event
`<event kind="repl-eval" eval="N">`. The script is `running` during its run, then `settled` or
`threw`.

**A call belongs to the script that made it.** A call with a `repl_` id is placed under the script
whose run contains it. When two runs overlap, because a detached script runs beside the next one, the
reading places the call by each script's `toolsUsed` and `refusedCalls`. When that does not decide,
the call is listed as not placed, with both scripts named. A call is never placed by guess.

**A refused call reads refused.** A call that has a PreToolUse and no PostToolUse when its script
ended is `refused`, with the refusal from the script's `refusedCalls` when it is there. A session's
state counts as open only the calls of scripts still running.

**Poll is a wait.** A `Poll` call reads as the seat waiting for its scripts. Each event it delivers
is attached to its script. It is not counted as a tool.

**A steer shows where the model read it.** A correction a hook emitted on an inner call is shown at
the end of that call's script, which is when the model read it.

**The session says Code Mode.** The digest and the cockpit's pane say the session is in Code Mode
(its `repl-mode` record, `code_mode` from `pane_agents`), with its count of scripts and of calls.

**The reading maps to spans.** A script is a parent and its calls are its children: the script a
span for the `REPL` call with its `toolu_` id, each call a child `execute_tool <tool name>` span
with its `repl_` id as `gen_ai.tool.call.id`. No exporter is part of this spec. The shape keeps one
possible.

### Data

```
Script
  n              number from "(dispatched #N)" and eval="N"
  tool_use_id    the REPL call's toolu_ id
  description    the REPL call's description
  code           tool_input.code of its PreToolUse, shown on request
  started_at, ended_at, duration_ms
  state          running | settled | threw
  result         tool_response.result, and in the verbatim reading the event's result
  stdout, stderr from tool_response
  calls          Call[] in order
  not_placed     Call[] that its run contains but cannot be decided
  steers         corrections delivered on its calls

Call
  tool_use_id    repl_<uuid>
  tool           its usual name: Bash, Read, Write, Edit, mcp__…
  brief          command, file path or MCP tool, as for a direct call
  state          done | refused | open
  at
```

### Creative Advancement Scenario: reading a seat at work

**User Intent**: Guillaume wants to know what a Code Mode seat is doing.
**Current Reality**: The seat has run eleven scripts, a twelfth is running, and a guard refused one
call in script 7.
**Natural Progression Steps**:
  1. The cockpit's dialogue lists the eleven scripts by description. The twelfth reads running, with
     the calls it has made so far.
  2. Script 7 lists its five calls, the third marked refused with the guard's text.
  3. He opens script 4's code from its row.
**Achieved Outcome**: He reads what the seat did and is doing without opening its transcript.
**Supporting Features**: the run of a script, the placing of calls, the refused state.

## Current Reality

Measured 2026-11-28 (jgwill/Miadi#1113) and 2026-11-24 (scout notes, miadi-chronicle://257):

- The session capture holds every inner call as its own PreToolUse and PostToolUse with a
  `repl_<uuid>` id and no field naming its script. The `REPL` call has its own PreToolUse
  (`code`, `description`) and a PostToolUse when the script ends, with `tool_response` {`code`,
  `result`, `stdout`, `stderr`, `toolsUsed`, `refusedCalls`}.
- The transcript writes inner calls as assistant records with `isVirtual: true`. A `REPL` call's
  tool_result is `(dispatched #N)`, and its output arrives later in a queue-operation record and in a
  Poll result as `<event kind="repl-eval" eval="N">`.
- `@miadi/hooks-interpreter` 0.13.1 has no notion of a script. Inner calls are loose tool runs,
  `Poll` counts as a tool, and a refused inner call stays in flight: the digest of session
  `3623a66e-66f8-4beb-9199-ad542621ef4d` read `tool-in-flight`, 6 calls opened with no recorded result.
- tide-runtime `read_dialogue` lists inner calls flat beside the script, shows `Poll` as a tool with
  no brief, and gives the script `(dispatched #N)` as its result. A script never shows as running.
  The pane inspector renders that list.
- Claude Code's own OpenTelemetry events carry the same `repl_` ids and do not show which script
  made a call. Its trace spans stay off in Code Mode.

## Path

jgwill/Miadi#1113 holds the steps and their state. Each resolves one part of the tension above:

1. `@miadi/hooks-interpreter` reads scripts: the run, the placing of calls, refused, `Poll` as a wait,
   Code Mode in the projection and the digest, tested on a fixture shaped like the measured payloads.
2. tide-runtime `read_dialogue` reads a script as one tool with its calls, pending until its event,
   the event's result in the verbatim reading. `pane_dialogue` says `code_mode`.
3. `@miadi/tide` and the pane inspector show a script with its calls.
4. The release reaches npm, PyPI, `miadi-tide` and :3335, and a Code Mode session is read back through
   the cockpit and `digest`.
