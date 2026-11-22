# RISE Specification: the seat that observes a decomposition's milestone

## Status: 📋 READY, NOT STARTED · Issue: jgwill/Miadi#1081

Guillaume, 2026-11-22: "yes we could start T2", then: get ready, propose the episode, and start nothing before his go. A seat started too early that day was stopped before it wrote anything. When he gives the go, it starts as Mia, his episode companion, in the episode he approves, on claude-fable-5-2 with Code Mode and without Remote Control. Its brief is `missions/t2-pde-lifecycle-brief.md` in that episode; the system it starts from (ERD, PdeLifecycle, three scenarios as they ran) is `diagrams/pde-milestone.sysdf.json` beside it. It was started with `mctgo T2 <session> --cwd <episode> --model claude-fable-5-2 --env CLAUDE_CODE_EXPERIMENTAL_CODE_MODE=1 --no-remote --prompt-file <primer>` (chronicle-tui 0.27.1): Code Mode does not start with Remote Control.

Guillaume asked for a strategy to include and start another handle so that the milestone's work continues across sessions and other agents can observe it: a T1 seat for session conformity, a T3 seat as witness, or a T2 seat for an event-driven state machine, its transitions and its ERD, drawn with stateloom, whose events are offered to the community. This spec proposes which, and what it does. It does not start it.

## R — Reverse Engineering

### The three teams (jgwill/miadi-orchestration-kit `teams/teams.json`)

| team | name | level | already does |
|---|---|---|---|
| T1 | Session continuity | the machine | the binding line for every Claude session (pane, argv, name history, team, episode), tmux save and restore, `tide agents restore` |
| T2 | Event path | the application | service events (`review.created`, `mail.received`) in `@miadi/hooks-core`, ledger and inbox in `@miadi/hooks-gateway`, stateloom state machines and ERDs |
| T3 | Witness | between William and the teams that build | session inventory records, digests of named sessions, what needs William |

### What the milestone produces that someone could observe

- One PDE folder, `.pde/2611220610--53973b5a-682b-43e5-8ed9-6a243289bb33/`, revised at every step: settle runs in `settlements/`, actions completed with evidence, commits naming jgwill/Miadi#1081.
- jgwill/mia-code `rispecs/miaco/decomposition-events/` (jgwill/mia-code#91) named seven `pde.*` event types over moments in miaco's code and an `events.jsonl` in the PDE folder. None is implemented.
- This seat's session is bound (T1's binding line) to miadi-tmux://mia@gaia:t8-miaco-decompose-fucking-unresolved-pde-2611220428, team T8 (Software development).

## I — Intent

**Primary intent.** The milestone's progress is something other agents and people read from durable artefacts: a lifecycle drawn as a state machine, a data model drawn as an ERD, and events a subscriber can follow, rather than a session's scrollback.

**Recommendation: a T2 seat, with T3 reading at each phase's close.**

- T1's work for this seat is already done by the binding line: the session resumes after a reboot without a dedicated seat. A T1 seat would check conformity of sessions, which this milestone does not yet need.
- T3 observes and reports, and needs something to read. What the milestone lacks is the readable form of its own lifecycle. T3 reads it at each phase's close (the witness inventory record for this session and the T2 seat).
- T2 produces that readable form, and it is the one choice that results in something the community can subscribe to.

## S — Specification

### What the T2 seat makes

1. **The PDE lifecycle as a stateloom state machine** (`rispecs/pde/pde-lifecycle.smdf.json`), validated with stateloom:

   | state | entered by |
   |---|---|
   | `requested` | a prompt reaches `miaco decompose run` |
   | `decomposed` | `pde-<uuid>.json` written |
   | `settling` | a settle run starts (right after, with `--settle`/`--yolo`, or later with `decompose settle`) |
   | `awaiting_author` | the run left at least one question for the author |
   | `acting` | no question left, or the author answered; actions open |
   | `step_committed` | a commit naming the issue completes an action; returns to `settling` |
   | `completed` | every action done |
   | `returned` | the North practice: the summary spoken into the circle and the episode |

2. **The data model as an ERD** (`rispecs/pde/pde.erdf.json`): Decomposition (uuid, root, prompt, engine, model, session, vessel) 1:N child Decomposition; Decomposition 1:N SettlementRun (stamp, engine, yolo, resumed_session) 1:N SettledItem (section, text, status, answer, question, evidence); Decomposition 1:N Ambiguity (owner, question); Decomposition 1:N Action (direction, completed, evidence) N:M Commit; Decomposition N:1 Issue (`owner/repo#n`); Decomposition N:1 Seat (session id, tmux name). Each entity with a lifecycle links to its machine (`stateOf`).
3. **Events.** The transitions above as `pde.*` events in `@miadi/hooks-core` (facts, not commands, as `review.created` is), reconciled with the seven names of jgwill/mia-code#91, carried by `@miadi/hooks-gateway` to its ledger. miaco writes `events.jsonl` in the PDE folder; the gateway reads it. Which events are offered outside the factory, and to whom, is Guillaume's decision (D4).
4. **A tour** (stateloom `write_tour`) that walks this milestone's PDE through its states with the real commits, for the community presentation Guillaume named.

### How it starts (on Guillaume's word)

```bash
miadi-chronicle teams new T2 t2-pde-lifecycle-events-<yymmddHHMM> --cwd /a/src/Miadi-18 \
  --prompt-file <the brief> -d
```

`teams new` declares the team before the agent starts, so the binding line records T2.

Its brief: jgwill/Miadi#1081, this spec, `.pde/2611220610--53973b5a-682b-43e5-8ed9-6a243289bb33/`, jgwill/mia-code `rispecs/miaco/decomposition-events/`, the `miadi-stateloom` plugin's `stateloom-design` and `stateloom-erd` skills. The brief follows `dispatch-discipline`: survey first, nothing it must not hold, follow-up by reading its digest.

## E — Exportation

- The two stateloom documents and the tour land in `rispecs/pde/` beside this spec.
- The events land through a jgwill/mia-code issue (miaco writes `events.jsonl`) and a jgwill/Miadi issue (hooks-core types, gateway reader), each citing jgwill/Miadi#1081 and jgwill/mia-code#91.
- T3's inventory record of each seat closes each phase.

## Related

- jgwill/mia-code#91 and `rispecs/miaco/decomposition-events/`
- `rispecs/events/`, `@miadi/hooks-core`, `@miadi/hooks-gateway`
- jgwill/miadi-orchestration-kit `teams/`
