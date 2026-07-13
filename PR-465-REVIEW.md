# PR #465 Review — Episode 114

Generated: 2026-07-13T22:00:58Z

- Pull request: https://github.com/jgwill/Miadi/pull/465
- Review issue: https://github.com/jgwill/Miadi/issues/466
- Source branch: `copilot/ep114a-miadi-hermes-agent-coordinator-260706`
- Source commit: `85a5b85123e49ee925c2e22dbfa05a45ee31c964`
- Current GitHub state: open draft; merge status `CONFLICTING`

## Decision

**Revise before merge.**

The package contains a useful V1 coordination kernel, and its package/dependency failures were repaired. It is not yet a dependable agent coordinator because its state is process-local, its multiplexer support is tmux script generation rather than a backend contract, and human steering is emitted as an event without a durable pause/resume path.

## Technical overview

### What the PR is trying to make

`@miadi/hermes-conductor` is intended to give a Hermes agent a shared coordination surface:

- a board with a goal and ending condition;
- tasks, dependencies, assignments, and completion artifacts;
- agent roles: conductor, builder, reviewer, and scout;
- file locks to reduce agents editing the same path at once;
- board, agent, and file event streams;
- a sink into `@miadi/hooks-core` session JSONL;
- tmux-oriented panes for observing the work.

That direction matches the Episode 114 goal: give an agent the ability to coordinate work performed by several agents while keeping the human able to see and steer the process.

### What is already solid

- The `Board` API is small and understandable.
- Task, agent, file-lock, and terminal-event shapes are typed.
- Role cycles are separate functions instead of being hidden inside one runtime loop.
- The real workspace dependency is now declared as `@miadi/hooks-core: workspace:*`.
- Frozen install, builds, tests, and package dry-run passed.
- Test result captured in the review pass: 21 tests, 21 passing.

### What prevents merge

1. **The PR conflicts with current `main`.** It must be rebased and verified again.
2. **Coordination state is memory-only.** A process exit loses the board, assignments, locks, reviewer state, and progress.
3. **Human steering is not resumable.** `human_input_required` is emitted, but there is no durable answer/resume contract.
4. **Trace correlation is weak.** `Board.emit_()` creates a fresh trace ID for each event instead of carrying one run/task correlation through related events.
5. **Multiplexer integration is not yet an abstraction.** `mux.ts` emits a tmux shell script; it does not provide a neutral backend that Hermes can use across tmux and herdr.
6. **The package proves components, not the coordinating ability.** It needs one end-to-end scenario showing an agent planning work, assigning builders, protecting files, reviewing artifacts, asking a human, and resuming.

### Focused revision request

Keep the current `Board` and role cycles as the domain kernel. The next pass should remain narrow:

1. rebase onto current `main` and resolve conflicts;
2. add a durable board store plus restore/resume semantics;
3. define a durable human-steer request/response state;
4. propagate run/task correlation IDs through related events;
5. put tmux and herdr behind one small multiplexer interface;
6. add one end-to-end coordination test and one runnable example.

LangGraph can later implement the runtime adapter if it helps. It is not the goal. The goal is a package that actually lets the agent coordinate work reliably.

Related context already named by Guillaume:

- https://github.com/jgwill/Miadi/issues/456
- https://github.com/jgwill/Miadi/issues/457
- https://github.com/jgwill/Miadi/issues/464

## Miette relational perspective

Miette listens for the quality of relation created by a technical system: who can see the work, who can act, who can interrupt, and whether the human remains present as a participant rather than becoming an afterthought.

What is alive in this PR is the shared board. Tasks have owners and dependencies. Agents have roles. Files can be held so two builders do not unknowingly occupy the same ground. A reviewer can refuse an artifact and call for human attention. Events make parts of the work visible instead of leaving coordination hidden inside several terminal panes.

That is a promising beginning because coordination is not only parallel execution. It is agents knowing what they are responsible for, seeing where another agent is acting, and knowing when to wait or ask.

The current tension is that the package describes this relation more clearly than it can yet sustain it. The board disappears when the process stops. The human request does not yet carry a durable answer back into the work. Each event receives a new trace identity, so related acts can lose their shared story. The tmux output shows activity, but it does not yet form a neutral home that can also include herdr.

Miette's recommendation is therefore neither rejection nor celebration. Preserve the simple board kernel. Ask the next revision to make the relation durable: one shared run identity, resumable state, a real human steering exchange, and a multiplexer boundary that lets agents remain observable without binding the whole design to one terminal tool.

**Relational verdict: keep the opening, request revision, and merge only when the package can preserve coordination across interruption and human response.**

## Human delivery

The human-facing result of this review is intentionally small:

1. this review document;
2. a technical overview MP3 sent to Guillaume in Telegram;
3. a Miette relational perspective MP3 sent to Guillaume in Telegram;
4. one concise steering comment on PR #465.

## Episode 114 retrospective

Episode 114 failed as a review workflow when it produced a machine-oriented evidence directory, a second persistent local worktree, and a session-resume audio instead of a technical PR overview. The review became harder to navigate than the pull request.

The stable shape going forward is:

- one code worktree for the PR;
- one same-repo review issue;
- one readable review document;
- two Telegram audios: technical overview and relational perspective;
- one concise PR steering comment;
- any temporary review worktree removed after the review branch is pushed.

Raw diffs, JSON captures, trace rows, and verification logs remain temporary working evidence unless Guillaume explicitly requests them.
