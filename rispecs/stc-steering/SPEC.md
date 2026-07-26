# STC Steering — Mino-Bimaadizi-Daa

Master spec for the surface that carries received content into a live agent
session. Ref: `jgwill/Miadi#549`, chronicle Episode 297.

## Intent

The four STC bots already *record* — `.github-hooks/stc` writes STC files, charts,
and a `stc:mention:*` key for every mention. What they did not do is *act*: a
mention landed in a log and stopped there. Mino-Bimaadizi-Daa is the keeper that
gives those four aspects one body; steering is how that body moves. A mention
becomes a rendered prompt, handed to an agent that can actually do the aspect's
work and leave a result someone can pick up.

## Desired state

Content received by **any** means — GitHub webhook, direct API call, or the
console UI — passes through one funnel, is rendered through a prompt set that a
human can edit without a deploy, and is handed to the agent in a named session.
The agent's conclusion lands in `stc:triage:*`, a namespace distinct from the
passive mention firehose, so "something was observed" and "something was decided"
are never confused. Every dispatch — sent, dry-run, or refused — is visible in a
log, because a mention that quietly failed to steer is worse than one that never
arrived.

## Current reality

- `POST /api/stc/steer` is the funnel. It accepts the camelCase `SteerInput`
  shape and the snake_case shape `.github-hooks/stc` already builds, so the
  webhook posts its existing payload unchanged. `GET` returns target liveness,
  config summary, and recent dispatches.
- `GET|PUT|POST /api/stc/steering` reads the prompt set, replaces it
  (validate → back up → atomic rename), and renders a preview without sending.
- `config/stc-steering.json` holds the editable set: a shared `preamble` that
  carries what was received, one `prompt` per aspect, and a shared `postamble`
  that carries the triage-key instruction. It is re-read on every call, so an
  edit takes effect immediately.
- `lib/stc/steering.ts` renders `{{variable}}` placeholders (24 of them,
  enumerated in `STEER_VARIABLES`), resolves the workspace through
  `resolveWorkspace`, derives the triage key, and dispatches.
- `/stc-steering` is the console: per-aspect prompt editor, variable reference,
  preview of the exact text that will be typed, dry run, and dispatch log.
- `scripts/stc-triage-key.sh` writes the triage key. It resolves
  `ITERAX_TOKEN_WRITER` itself and refuses any key outside `stc:triage:`, so no
  prompt, config file, or tmux scrollback ever carries the secret.

## Structural tension and how it resolves

**Typing into a live pane is touching a relation, not writing to a queue.** The
tension is between wanting automation to move work forward and owing the human
whose session it is a pane that stays theirs. It resolves through constraints
rather than trust:

- Steering refuses when the config is disabled, the aspect's template is
  disabled, or the session is not running — and records the refusal with its
  reason instead of failing silently.
- A malformed `config/stc-steering.json` yields a fallback with
  `enabled: false`, so a broken edit sends nothing rather than sending garbage.
- Dispatch uses `execFile` with an argument array. An arbitrary GitHub comment
  body is never handed to a shell.
- The target composer submits on Enter, so a multi-line prompt would fire in
  fragments. `prepareForTmux` collapses the rendered prompt to one line and keeps
  the readable version in the log.
- The prompts ask the agent to *draft* GitHub moves, never to post them. The
  send stays with the human.

## Why not `@miadi/tide`'s `sendKeys()`

`@miadi/tide` already owns a safe tmux transport, and reusing it was the first
choice. It does not fit this path: it addresses a single pane id (`%56`) where
steering addresses a session by name so the pane can be replaced without
reconfiguration; it caps a message at 2000 characters where rendered prompts run
past 1700 and are configurable to 6000; and `requireSteerGate` requires an
interactive TTY or a process-wide `TIDE_ALLOW_NON_INTERACTIVE_RUN=1`, while the
webhook path has no TTY. Disabling that gate globally to fit would weaken a
protection that exists on purpose, so this module keeps its own
session-addressed dispatch under the same no-shell discipline.

## Path

1. **Landed** — funnel, config, engine, console, webhook wiring, triage helper.
2. **Landed** — the unauthenticated `/api/memory` call in
   `scripts/mino-bimaadizi-daa-stc.sh` now carries a writer token; it had been
   returning 401 and losing the state it believed it was storing.
3. **Open** — surface `stc:triage:*` results back in `/stc-monitor` beside the
   charts, so a triage and the chart it advanced are read together.
4. **Open** — a second transport (`herdr`, or tide once session addressing and
   the length cap allow it) selected by `target.kind`.
5. **Open** — per-workspace steering overrides, so one repo can steer while
   another only records. Today `enabled` is global.
6. **Open — observed in the first live run.** Five dispatches spaced 45s apart
   arrived faster than the agent finished each, so the target composer queued
   them ("Press up to edit queued messages"). Nothing was lost, and the queue is
   the agent's own, but a busy stretch of webhooks will pile up behind whatever
   is in flight. Two candidate resolutions, neither implemented: read the pane
   before sending and hold when it is working, or give `target` a queue policy
   (a minimum interval, or coalescing repeat mentions on the same issue and bot).
   Until then, treat rapid same-session dispatch as deliberate queueing rather
   than parallel work.

## Boundaries

This spec does not claim that the agent's triage is correct, that the prompts are
final, or that any GitHub artifact is created by steering. It claims only that
received content reaches a named session through an editable prompt, and that the
outcome of that handoff is recorded.
