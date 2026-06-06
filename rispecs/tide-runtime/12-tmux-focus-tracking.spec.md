# R12 - Tmux Focus Tracking RISE Spec
<!-- Ref: jgwill/Miadi#265; jgwill/Miadi#250; related launch boundary: jgwill/Miadi#326 -->

**Version:** 0.1
**Status:** Draft / proving sketch
**Parent:** `rispecs/tide-runtime/00-tide-runtime-master.spec.md`
**Related Runtime Boundary:** `rispecs/miadi-code/miadi-agent/contracts/01-launch-contract.spec.md`
**Date:** 2026-05-19

---

## Core Creative Intent

Tide Runtime should be able to notice whether the terminal substrate can
report focus transitions reliably, then carry that capability signal into
Miadi-Agent launch and resume flows.

The work begins with a small Claude Code warning:

```text
tmux focus-events off - add 'set -g focus-events on' to ~/.tmux.conf and reattach for focus tracking
```

The intent is not just to silence the warning. The intent is to create a
runtime habit: when an agent resumes inside tmux, Tide Runtime can describe the
terminal room it is standing in, including whether focus tracking is trustworthy.

---

## RISE Analysis

### R - Reverse-engineer Current Reality

- Claude Code surfaces `tmux focus-events off` only after an interactive resume.
- The warning is visible to the human, but not captured as structured Tide Runtime
  context.
- Current Tide Runtime code already observes tmux panes, pane IDs, cwd, commands,
  and named session attach plans.
- The current tmux server reports:
  - `tmux 3.2a`
  - global `focus-events off`
  - server `focus-events off`
- `~/.tmux.conf` does not currently include `set -g focus-events on`.
- The live Storyweaver pane is a useful exemplar:
  `st-miadi-orchestration-kit-storytelling-rispecs-HTML-18:0.0`, pane `%18`,
  command `claude`.

### I - Intent-extract

William wants to create a session substrate where:

1. manual tmux inspection becomes implementation feedstock for Tide Runtime
2. focus tracking readiness is reported before it becomes a provider warning
3. narrative launch functions carry terminal facts into the prompt context
4. academic, engineering, and storytelling audiences can each read the same
   event through their own lens

### S - Specify

Tide Runtime should expose a `TmuxFocusReport` capability object.

```ts
interface TmuxFocusReport {
  tmux_available: boolean;
  tmux_version?: string;
  focus_events_global: "on" | "off" | "unknown";
  focus_events_server: "on" | "off" | "unknown";
  target?: {
    requested: string;
    resolved: boolean;
    session_name?: string;
    window_index?: string;
    window_name?: string;
    pane_id?: string;
    pane_active?: boolean;
    command?: string;
    cwd?: string;
  };
  recommendation: {
    action: "none" | "edit_tmux_conf_and_reattach" | "install_tmux" | "inspect_target";
    text: string;
    destructive: false;
    requires_human: boolean;
  };
  captured_at: string;
}
```

### E - Export

The proving function in `scripts/fn_llm.sh` exports this shape as prompt
context for a narrative session:

```bash
newsession_with_tmux_focus_narrative <namespace> <issue_workdir> \
  --target <tmux-target> \
  --prepare
```

The durable Tide Runtime implementation should later export the same data through:

- `tide doctor`
- `tide operator terminals --format json`
- `tide session new/attach` dry-run output
- Miadi-Agent launch request metadata
- narrative chronicle seed artifacts

---

## Structural Tension

| Current Reality | Desired Outcome | Natural Progression |
|---|---|---|
| Provider UI notices `focus-events off` after resume | Tide Runtime reports focus readiness before launch or attach | Add a read-only focus capability report to Tide Runtime diagnostics |
| Shell functions manually run tmux commands | Runtime code owns typed tmux observation | Promote useful shell diagnostics into `runtime/tide-runtime` helpers and tests |
| Terminal warnings are ephemeral | Session packs preserve terminal substrate state | Include focus report refs in launch metadata and chronicle seeds |
| The human sees a warning without context | Each audience gets the right frame | Export engineering contract, academic framing, and story seed from one observation |

---

## Safety Boundary

Tide Runtime may:

- read `tmux -V`
- read `tmux show-options -gqv focus-events`
- read `tmux show-options -sqv focus-events`
- read `tmux display-message` for a requested target
- recommend `set -g focus-events on`
- recommend detach and reattach

Tide Runtime must not silently:

- edit `~/.tmux.conf`
- reattach tmux clients
- send keys to agent panes
- change server options outside explicit active-controller approval

Immediate experiments may print this command as an operator choice:

```bash
tmux set-option -g focus-events on
```

That command is a live server change and should remain human-approved.

---

## Acceptance Criteria

- `tide doctor` reports tmux focus-events state when tmux is installed.
- `tide operator terminals --format json` can include a focus report for an
  explicit pane target.
- `tide session new` and `tide session attach` dry-runs include focus
  readiness when a command is intended to launch a focus-sensitive provider.
- Missing tmux returns a structured report with `tmux_available=false`.
- `focus-events off` returns a non-destructive recommendation to edit
  `~/.tmux.conf` and reattach.
- Tests cover on/off/unknown option parsing and invalid tmux target handling.
- Miadi-Agent launch metadata can carry a focus report without embedding
  provider-specific Claude Code behavior.

---

## Downstream Enabling Scenario

The live `st-miadi` Claude pane is preparing a deep-research orchestration for
the Miadi Storyweaver domain:

- parallel research agents for narrative theory, AI-assisted writing,
  multi-agent orchestration, storyteller communities, and local vault knowledge
- a `foundations/` directory with academic-field subfolders
- Markdown survey outputs with compact topic summaries
- HTML exploration pages opened in Chrome
- GitHub issues, commits, and pushes after the research artifacts stabilize
- approval prompts for web search and other provider-mediated actions

Tide Runtime focus tracking matters because this kind of orchestration is
long-running, multi-agent, and approval-sensitive. The runtime should help the
operator know:

1. which tmux pane owns the orchestration
2. whether the pane can report focus changes
3. whether the provider is idle, awaiting approval, or actively running agents
4. which artifacts were created from the session
5. where the continuation and re-entry commands live

This scenario should become a future acceptance fixture for Miadi-Agent:
launch a research orchestration, observe its tmux substrate, preserve focus
readiness, and connect the resulting artifacts to issue/commit traceability.

---

## Academic Coverage Gap Surface

The deep-research orchestration should not only collect sources. It should also
show what remains academically uncovered. The current primary wave covers:

- narrative theory and narratology
- AI-assisted writing and creative generation
- multi-agent systems and orchestration
- storyteller communities and practice
- local vault/prior Miadi knowledge

The first gap queue should explicitly check:

- digital humanities
- HCI and CSCW
- computational creativity
- knowledge organization and information science
- Indigenous methodologies and protocol
- AI ethics, consent, and cultural safety
- game studies and interactive narrative
- media studies and transmedia storytelling
- learning sciences and writing pedagogy
- psychology of creativity and cognition
- archives, memory, and provenance
- copyright, authorship, and intellectual property
- sociology of creative labor

The helper script `scripts/orchestrate-storyweaver-foundations-research.sh`
materializes this as `foundations/storyweaver/ACADEMIC-COVERAGE-MATRIX.md` and
`foundations/storyweaver/ACADEMIC-GAP-QUEUE.md`. It is dry-run by default and
uses `--write` when the operator is ready to scaffold or refresh the matrix.

---

## First Implementation Moves

1. Extract a `tmux_focus.py` helper in `runtime/tide-runtime`.
2. Add a `TmuxFocusReport` dataclass or typed dict.
3. Add unit tests with mocked subprocess calls for `on`, `off`, unavailable,
   and target-not-found cases.
4. Extend `tide doctor` with a `tmux_focus_events` check.
5. Extend terminal inventory JSON with optional `focus_report`.
6. Keep `scripts/fn_llm.sh` as the operator proving surface until runtime code
   owns the behavior.

---

## Chronicle Seed

A resumed Claude session showed a small warning about tmux focus-events. That
warning named a missing sense organ in the terminal substrate. The work turns
that moment into Tide Runtime memory: the runtime learns to tell whether it can
feel focus changes, then carries that knowledge into launch, resume, and story.
